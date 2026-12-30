// 宠物：需求 → 动机 → 行为。每只都有自己的性格、记忆、作息和关系。
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;

  // 四分之一档缩放时，半像素恰好落在两格交界。微移 1/16 屏幕像素，
  // 让画布最近邻和手指的像素中心选到同一侧。整数倍保留原位。
  function pixelBias(s) {
    return !Number.isInteger(s) && !G.isle && G.save?.settings.mode==='mini' ? 1/16 : 0;
  }

  const NEED_KEYS = ['hunger', 'thirst', 'bladder', 'energy', 'fun', 'social', 'battery'];
  // 这些动作需要整只露出来（提醒）
  const POP = new Set(['remind', 'remindDrink', 'bigStretch', 'landing', 'emerge', 'enterDoor']);
  PP.NEED_NAMES = { hunger: '饱腹', thirst: '水分', bladder: '如厕舒适', energy: '精力', fun: '快乐', social: '陪伴', battery: '社交余力' };

  function randomTraits(species) {
    const bias = PP.SPECIES[species].bias;
    const t = {};
    for (const [k] of PP.TRAITS) t[k] = U.clamp(0.5 + ((bias && bias[k]) || 0) + U.rand(-0.32, 0.32), 0.02, 0.98);
    return t;
  }

  const NAMES = ['团子', '豆包', '麻薯', '年糕', '布丁', '奶盖', '芝麻', '可乐', '土豆', '饭团', '咕噜', '橘子', '小满', '栗子', '雪球', '汤圆', '奶酪', '花卷', '馒头', '蛋挞', '西米', '糯米', '核桃', '芋圆'];
  PP.randomName = () => { const used = new Set(PP.G.pets.map((p) => p.d.name)); const free = NAMES.filter((n) => !used.has(n)); return U.pick(free.length ? free : NAMES); };

  // 竖景的野生伙伴常和同伴去同一个草窝。起步时分配前后排，途中仍由原来的走路/跳跃动画走到那里。
  function spaceHerd(dt) {
    const scene=PP.scene;
    if (G.isle || G.bar || G.save?.settings.mode!=='band' || G.pets.length<2 ||
        !scene?.vzone || scene.inside?.() || !G.pets.some(p=>p._herdGoal)) return;
    const lay=scene.layout(), zone=scene.vzone(), depth=scene.vdepth();
    if (!lay?.L?.v || !zone || depth<1 || zone[1]>G.W) return;
    const [lo,hi]=zone,S=G.S,view=scene.view(),rear=scene.vground()-depth,V=lay.L.v;
    const taken=[],moving=[];
    // 路过的身体只占临时位置，最后站住的地方与互动地点优先保证。
    function reserve(p,x,y) {
      taken.push([x,y,1]);
      if(p._herdSpawn||p.target==null||p.surf)return;
      const dx=p.x-x,dy=p.y-rear-y,n=Math.min(4,Math.floor(Math.hypot(dx,dy)/(14*S)));
      for(let i=1;i<=n;i++)taken.push([x+dx*i/n,y+dy*i/n,.12]);
    }
    for (const p of G.pets) {
      const task=p.ecoTask,spot=lay.L.spots[task?.spot];
      // 指定互动、回巢、串门都有确切落点，只给它们留位置。
      // 只接纳这一帧和上一帧发起的行动。伙伴中途加入时不能重排一个早已站好的队伍。
      const mobile=p._herdGoal && p.taskStart>=G.t-dt-1e-6 && p.target!=null && p.d.wild && p.action==='eco' &&
        task?.scene===view && !task.home && !task.friend && task.kind!=='visit' && task.jit==null &&
        (!spot?.water || task.kind==='swim') && !spot?.hang && !p.surf && !p.transit && !p.sleeping &&
        !p.busy && !p.frozen && !p.partner && !p.inDoor && !p.inDen && !p.sinkOut && !p.outing;
      p._herdGoal=false;
      if (mobile) moving.push(p);
      else if (!p.held && !p.inDoor && !p.inDen && !p.outing) {
        const y=p.surf ? p.y-rear : (p.tLane??p.lane??.75)*depth;
        reserve(p,p.target??p.x,y);
      }
    }
    // 从左到右保留原队形。距离按原画格子计算，换显示尺寸后仍能看见后排的脸。
    const fixed=p=>{ const spot=lay.L.spots[p.ecoTask.spot];return spot?.water||spot?.perch?1:0; };
    moving.sort((a,b)=>fixed(b)-fixed(a)||a.target-b.target);
    for (const p of moving) {
      const task=p.ecoTask,spot=lay.L.spots[task.spot],fixedRow=spot?.water||spot?.perch;
      const anchor=spot&&(fixedRow||task.kind==='soak')?spot.c*lay.g.u:p.target;
      const cx=U.clamp(anchor,lo,hi),cy=(p.tLane??p.lane??.75)*depth;
      let tx=cx,ty=cy,best=Infinity;
      function consider(x,y,shade=0) {
        if (x<lo || x>hi || y<0 || y>depth) return;
        let score=((x-cx)/S)**2+((y-cy)/S)**2+shade*120;
        for (const [ox,oy,weight] of taken) {
          const dx=Math.abs(x-ox)/S,dy=Math.abs(y-oy)/S;
          const d=Math.max(dx/30,dy/22);
          if(d<1)score+=37000*(1-d)**2*weight;
          // 先把脸错开，拥挤时允许相邻的尾巴和远侧的脚稍有交叠。
          if(dx<15&&dy<18)score+=(18-dy)*(15-dx)*620*weight;
          if (score>=best) return;
        }
        if (score<best) { best=score; tx=x; ty=y; }
      }
      // 同一处下水的鸭子或上树的猴子只在原有水平范围内错开，不改水深和树枝高度。
      if (fixedRow) {
        const group=moving.filter(q=>q.ecoTask.spot===task.spot);
        const offset=group.length>1?group.indexOf(p)/(group.length-1)*2-1:0;
        tx=group.length>1?U.clamp(cx+offset*14*S,lo,hi):U.clamp(p.target,lo,hi);
        best=0;
      } else {
        // 使用地图自己的可站立地面，避开树冠、栏杆和家具。没有采样点时沿用活动带。
        for (const [x,y,shade] of V.banks||[]) {
          const px=V.cx0+x*V.p;
          consider(px,lay.g.y0+y*V.p-rear,shade);
        }
      }
      if (!Number.isFinite(best)) {
        consider(cx,cy);
        if (best>0) for (let x=cx-60*S;x<=cx+60*S;x+=4*S) {
          consider(x,cy); consider(x,depth);
          for (let y=0;y<depth;y+=4*S) consider(x,y);
        }
      }
      p.target=tx; p.tLane=ty/depth;
      // 仅首次现身可以改出生点。已在镜头里的一律自己走，不在靠近时把同伴推开。
      if (p._herdSpawn) {
        p.x=tx+U.clamp(p.x-tx,-2*S,2*S);
        p.x=U.clamp(p.x,lo,hi);
        p.lane=(ty+U.clamp((p.lane??.75)*depth-ty,-1.5*S,1.5*S))/depth;
        p.y=p.floor;
      }
      const height=fixedRow&&Number.isFinite(spot.r)?lay.g.y0+spot.r*lay.g.u-rear:ty;
      reserve(p,tx,height);
      if(Math.abs(height-ty)>10*S)taken.push([tx,ty,.25]);
    }
  }

  class Pet {
    static create(species, coat, name, opts = {}) {
      const sp = PP.SPECIES[species];
      const shiny = opts.shiny != null ? opts.shiny : Math.random() < 1 / 40;
      const d = {
        id: U.uid(), species, coat: coat || U.pick(sp.coats), name: name || PP.randomName(), shiny,
        lop: species === 'rabbit' && Math.random() < 0.25,
        born: Date.now(), traits: randomTraits(species),
        needs: { hunger: 75, thirst: 75, bladder: 85, energy: 92, fun: 60, social: 50, battery: 90 },
        affection: 5, trust: 50, rel: {}, stats: { pets: 0, pokes: 0, feeds: 0, gifts: 0, fetch: 0, tricks: 0 },
        memories: [], adapt: new Array(24).fill(0), stash: 0, x: null,
      };
      return new Pet(d);
    }
    constructor(d) {
      this.d = d;
      /* 修老存档：有的物种性格只写了一半，算出来是 NaN，它就不饿不困也不想玩 */
      if (d.traits && PP.TRAITS) { const fresh = randomTraits(d.species); for (const [k] of PP.TRAITS) if (!Number.isFinite(d.traits[k])) d.traits[k] = fresh[k]; }
      if (d.needs) { const def = { hunger: 75, thirst: 75, bladder: 85, energy: 92, fun: 60, social: 50, battery: 90 }; for (const k in def) if (!Number.isFinite(d.needs[k])) d.needs[k] = def[k]; }
      // 运行时状态
      this.x = d.x != null ? d.x : U.rand(G.W * 0.2, G.W * 0.8);
      this.y = G.ground; this.vx = 0; this.vy = 0;
      this.facing = U.chance(0.5) ? 1 : -1;
      this.t = U.rand(0, 10);
      this.anim = 'idle'; this.eyes = 'open'; this.mouth = 'w'; this.look = [0, 0];
      this.blush = false; this.ears = 'up'; this.cheeks = false; this.wag = null;
      this.transform = null; this.squash = 0; this.stretch = 0; this.struggle = false;
      this.blinkT = U.rand(2, 5); this.blinking = 0;
      this.gen = null; this.action = null; this.waitT = 0; this.waitFn = null;
      this.target = null; this.running = false;
      this.bubble = null;
      this.held = false; this.airborne = false; this.fallFrom = 0;
      this.expr = null; // 临时表情 {eyes,mouth,until}
      this.petting = 0; this.lastPetFx = 0;
      this.pokeTimes = []; this.sulk = 0;
      this.dizzy = 0; this.carry = null;
      this.lookTarget = null; this.attention = 0;
      this.sleeping = false; this.lastDecision = 0;
      this.partner = null;
      this.purr = 0;
      this.cooldown = {};
      // 果冻弹簧：jy 拉伸量（+拉长 -压扁），jsk 左右摇晃，tsw 尾巴摆动
      this.jy = 0; this.jvy = 0; this.jsk = 0; this.jvsk = 0; this.tsw = 0; this.tvs = 0;
    }
    jolt(vy = -3, vsk = 0) { this.jvy += vy; this.jvsk += vsk; }
    updateJelly(dt) {
      const steps = Math.ceil(dt / 0.008), h = dt / steps;
      for (let i = 0; i < steps; i++) {
        // 欠阻尼弹簧：会回弹两三下，Q 弹的来源
        this.jvy += (-260 * this.jy - 9 * this.jvy) * h; this.jy += this.jvy * h;
        this.jvsk += (-200 * this.jsk - 7 * this.jvsk) * h; this.jsk += this.jvsk * h;
        const target = (this.anim === 'sleep' ? 0 : Math.sin(this.t * (this.wag || 1.6)) * 0.9) - (this.target != null ? Math.sign(this.target - this.x) * 1.2 : 0);
        this.tvs += (60 * (target - this.tsw) - 6 * this.tvs) * h; this.tsw += this.tvs * h;
      }
      this.jy = Math.max(-0.45, Math.min(0.6, this.jy)); this.jsk = Math.max(-4, Math.min(4, this.jsk));
    }
    get sp() { return PP.SPECIES[this.d.species]; }
    get name() { return this.d.name; }
    get pal() {
      if (this.d.custom) return PP.SPR.customPal(this.d.species, this.d.custom);
      const P = PP.SPR.PAL[this.d.species];
      if (this.d.shiny && !this.d.coatOverride && P.shiny) return P.shiny;
      return P[this.d.coat] || P[Object.keys(P)[0]];
    }
    get tr() { return this.d.traits; }
    get n() { return this.d.needs; }
    get affLevel() {
      const a = this.d.affection;
      return a < 20 ? 0 : a < 60 ? 1 : a < 150 ? 2 : a < 300 ? 3 : 4;
    }
    get affName() { return ['陌生', '熟悉', '喜欢你', '很亲近', '形影不离'][this.affLevel]; }
    get mood() {
      const n = this.n;
      let m = (n.hunger * 1.2 + n.thirst + n.bladder * 0.6 + n.energy * 0.7 + n.fun * 1.1 + n.social * 0.8 + n.battery * 0.5) / 5.9;
      const dirt = G.items.filter((i) => i.type === 'poop').length;
      m -= dirt * 6 * (0.5 + this.tr.neat);
      if (this.sulk > 0) m -= 20;
      return U.clamp(m, 0, 100);
    }
    get moodName() {
      const m = this.mood;
      if (this.sleeping) return '睡得正香';
      if (this.sulk > 0) return '在生你的气';
      return m > 80 ? '超开心' : m > 62 ? '心情不错' : m > 45 ? '还行' : m > 28 ? '有点低落' : '很难过';
    }
    get headPos() {
      const S = G.S * (this.scaleMul || 1);
      // 侧身的四脚动物：头在前面，用画的时候记下来的位置
      if (this._head && ((!G.isle && this._headPose === this.anim && (this.transform||null)===(this._stamp?.poseTransform||null)) || PP.QUAD?.has(this.d.species))) return [this.x + (this._head[0] - 16) * S, this.y + (this._head[1] - 31) * S + this.sinkPx() + (this.wade || 0)];
      return [this.x + this.facing * S, this.y - (this.anim === 'sleep' || this.anim === 'lie' ? 13 : 19) * S + this.sinkPx() + (this.wade || 0)];
    }
    get busy() { return this.held || this.airborne; }
    // 脚下的地面：场景里按前后排 / 水面 / 高处算，极简模式就是屏幕底边
    get floor() { return PP.eco ? PP.eco.floorY(this) : G.ground; }
    // 被鼠标指着（或者它的图标环开着）：原地停下来看着你
    get frozen() { return (G.hoverPet === this || PP.ringPet === this || PP.ui?.namesPet?.(this)) && !this.held && !this.airborne && !this.doorBusy() && !this.transit; }
    // 乖乖待着：这只单独设置的，或者全局“工作模式”
    get calm() { return !!(G.save && ((G.save.settings.mode === 'mini' && !G.isle) || G.save.settings.quiet)); } // 小岛上可以自在地过日子
    // 只露个头：沉到屏幕底边以下的像素数
    sinkPx() { if (!this.peek) return 0; return (this.anim === 'sleep' || this.anim === 'lie' ? 8 : 15) * G.S; }

    bodyH() {
      const S=G.S*(this.scaleMul||1);
      const h=this.anim==='sleep'||this.anim==='lie'?21:28;
      return (G.isle ? h : Math.max(h,this._stamp?.extent?.top||0))*S-this.sinkPx();
    }
    hit(mx, my) {
      if (this.inDoor || this.outing || this.inDen || this.isleHide || PP.ui?.atPortrait?.(this)) return false;
      const S = G.S * (this.scaleMul || 1);
      const top = (this.anim === 'sleep' || this.anim === 'lie' ? 21 : 28) * S - this.sinkPx();
      const half = ((PP.QUAD && PP.QUAD.has(this.d.species)) || (PP.VOX && PP.VOX.has(this.d.species)) ? 14 : 10) * S;
      // 长耳朵、角尖、尾巴也可以点。只扩到这一帧真实画出的格子，不拦住其余桌面区域。
      if (!G.isle && this._stamp && this._headPose===this.anim && !this.peek) {
        const b=this._stamp, shift=pixelBias(b.fine?S/2:S);
        let u=Math.floor(mx)+.5, v=Math.floor(my)+.5;
        if(b.rub) {
          const r=b.rub;
          v=r.y+(v-r.y)/r.sy;
          u=r.x+(u-r.x-(v-r.y)*r.skew)/r.sx;
        }
        const stamp=b.fine||b,r=b.fine?2:1;
        const x=Math.floor((u-Math.round(this.x-16*S)-shift)*r/S);
        const y=Math.floor((v-Math.round(this.y-31*S+(this.wade||0))-shift)*r/S);
        if(stamp.get(x,y))return true;
        if (G.save?.settings.mode==='mini'&&!this.sinkOut&&!this.edgePeek) {
          // 透明桌面只拦本帧有颜色的像素。最小档外扩一格会让毛尖先吞掉旁边的点击。
          return false;
        }
      }
      if (!G.isle && this._head && !this.peek) {
        const [hx,hy] = this.headPos;
        if (Math.abs(mx-hx) <= 4*S && Math.abs(my-hy) <= 4*S) return true;
      }
      return mx > this.x - half && mx < this.x + half && my > this.y - top + (this.wade || 0) && my < this.y + G.S * 2;
    }
    hitHead(mx, my) {
      const S = G.S * (this.scaleMul || 1); const [hx, hy] = this.headPos;
      return Math.abs(mx - hx) < 9 * S && Math.abs(my - hy) < 8 * S;
    }

    // ---------- 说话 / 表情 ----------
    say(text, dur = 3.2, kind = 'say',routine='') {
      if (!text) return;
      if (kind !== 'remind' && (G.save.settings.quiet || PP.F?.hushed?.() ||
          this.bubble?.kind==='remind' || (PP.sleepTime?.() && !this._forceSay))) return;
      this.bubble = { text, icon:null, t:0, dur, kind, routine };
      if(kind==='remind')PP.F?.followReminder?.(this,this.bubble);
      if (kind!=='remind') PP.audio?.chirp?.(this);
    }
    think(icon, dur = 2.4, label) {
      if (G.save?.settings.quiet || PP.F?.hushed?.() || this.bubble?.kind==='remind') return;
      this.bubble={text:null,icon,label:label ?? PP.ICON_TEXT[icon] ?? '',t:0,dur,kind:'think'};
    }
    line(key, dur) {
      const arr = (this.sp.lines && this.sp.lines[key]) || PP.LINES[key];
      if (arr) this.say(U.pick(arr), dur);
    }
    setExpr(eyes, mouth, dur = 1.5) { this.expr = { eyes, mouth, until: this.t + dur }; }
    emote(icon) { const [hx, hy] = this.headPos; PP.fx({ x: hx + U.rand(-4, 4), y: hy - 14 * G.S, vy: -24, icon, life: 1.4, s: Math.max(1, G.S - 1) }); }
    remember(icon) { this.d.memories.push(icon); if (this.d.memories.length > 12) this.d.memories.shift(); }
    log(text, kind) { PP.diary.add(this, text, kind); }
    count(key, n = 1) { PP.diary.count(this, key, n); }
    addAff(v) {
      this.d.affection = Math.max(0, this.d.affection + v);
      PP.diary.count(this, 'aff', v);
    }
    relWith(other) { return this.d.rel[other.d.id] != null ? this.d.rel[other.d.id] : (this.d.rel[other.d.id] = PP.initialRel(this, other)); }
    addRel(other, v) { this.d.rel[other.d.id] = U.clamp(this.relWith(other) + v, 0, 100); }

    // ---------- 行为调度 ----------
    run(name, genFn, ...args) {
      // 第一人称：主角归你操控，它自己想干的事（饿了去吃、到点去睡、到处逛）一律不做；只有你按 E / 点了东西才去
      if (PP.fpOwns && PP.fpOwns(this) && name !== 'fp' && !PP.fpAllow) return;
      const showing=!G.isle&&(name==='special'||name==='trick'||name==='play');
      if(showing&&name!=='play'&&this.action==='knead'&&this.anim==='type'&&G.user.typing)return;
      // 正在进出小门时不许被别的事打断（不然会卡在“电脑里”看不见）
      if (this.doorBusy() && name !== 'emerge' && name !== 'enterDoor') return;
      // 躲在屏幕边上只露头的时候：别的事（打招呼、陪打字、节日活动…）都不把它整只拽出来；只有你拖它 / 点它才出来
      if (this.action === 'edgePeek' && this.edgePeek && !['edgePeek', 'enterDoor', 'emerge'].includes(name)) return;
      if (this.action === 'peekIdle' && G.save && G.save.settings.peek && !['peekIdle', 'enterDoor', 'emerge', 'poked', 'petted', 'trick', 'held'].includes(name)) return;
      if (this.gen) { try { this.gen.return(); } catch (e) { } }
      this.cleanupAction();
      this.action = name; this.gen = genFn.call(this, ...args);
      if(showing)this._stageMotion=!G.save?.settings?.reduceMotion;
      this.waitT = 0; this.waitFn = null;
      this.step();
    }
    doorBusy() { return (this.action === 'emerge' || this.action === 'enterDoor') && !!this.gen; }
    interrupt(force) {
      if (!force && this.doorBusy()) return;
      if (this.gen) { try { this.gen.return(); } catch (e) { } }
      this.cleanupAction();
      this.gen = null; this.action = null; this.waitT = 0; this.waitFn = null; this.target = null;
      this.deskTravel=null;
    }
    cleanupAction() {
      this._herdGoal=false;
      if(!G.isle){this.hopP=this.hopY=0;this.hopScale=1;this._resume=null;
        // 到达后生成器可能直接换成待机。只保留未完的收脚，主动打断仍清空。
        if(this.target!=null||this.deskTravel?.facing!==this.facing)this.deskTravel=null;}
      if (!G.isle && (this.action==='trick'||this.action==='special'||this.action==='play')) this.finishTrick();
      this.sleeping = false; this.sinkOut = 0; this.transit = false; this.transform = null; this.scaleMul = 1; /* 伸大懒腰被打断时会一直保持两倍大，这里复原 */ this.cheeks = this.cheeks && this.action === 'stash';
      if (this.partner && this.partner.partner === this) this.partner.partner = null;
      this.partner = null;
      this.ears = 'up'; this.wag = null; this.blush = false;
      if (this.carry && this.carry.type !== 'ball') { this.carry.carriedBy = null; this.carry = null; }
    }
    finishTrick() {
      this.anim='idle'; this.eyes='open'; this.mouth='w'; this.transform=null;
      this.flying=false;this.pawStep=0;this._stageMotion=false;this.wingAt=null;this.leanTurn=null;this.pounceAt=this.eelRoll=this.hideFraction=this.talentBeat=null;this.pounceLift=0;this._autoPlay=false;
      this.wag=null;
    }
    step() {
      if (!this.gen) return;
      let r;
      try { r = this.gen.next(); } catch (e) { console.error(e); r = { done: true }; }
      // 趴下泡澡时露出眼鼻，水线不能淹到耳尖。
      if (!G.isle && this.ecoTask?.kind==='soak' && this.anim==='lie' && this.wade)
        this.wade=Math.min(this.wade,5*G.S);
      if (r.done) {
        if (!G.isle && (this.action==='trick'||this.action==='special'||this.action==='play')) this.finishTrick();
        this.gen = null; this.action = null;
        if (this.anim === 'walk' || this.anim === 'run') this.anim = 'idle';
        return;
      }
      const v = r.value;
      if (typeof v === 'number') this.waitT = v;
      else if (typeof v === 'function') this.waitFn = v;
      else this.waitT = 0;
    }

    // 走路
    goto(x, run = false, lane) {
      // 小岛上：在世界里走（匀速、绕开房子、走楼梯），不是在屏幕上横着滑
      if (G.isle && PP.isle && PP.isle.gotoX && G.pets.includes(this)) { this.running = run; this.hang = false; PP.isle.gotoX(this, x, run); return () => !this.iw; }
      this.target = U.clamp(x, 20, G.W - 20); this.running = run; this.hang = false;
      // 极简模式：只在右下角那一小块走动
      if (G.save && G.save.settings.mode === 'mini' && PP.miniZone) { const [a, b] = PP.miniZone(); this.target = U.clamp(this.target, a, b); }
      // 场景里走路时顺便换一排（往前 / 往后），看起来是在场景里走，不是在一条线上
      // 竖着的小场景：屏幕上别处的目标按比例挪进那块地里；走路是平面上走（左右 + 前后一起）
      const vz = !G.isle && !G.bar && PP.scene && PP.scene.vzone && G.pets.includes(this) ? PP.scene.vzone() : null;
      if (vz) { if (x < vz[0] || x > vz[1]) this.target = vz[0] + U.clamp(x / G.W, 0, 1) * (vz[1] - vz[0]); this.target = U.clamp(this.target, vz[0], vz[1]); if (lane == null && !this.surf && Math.random() < 0.85) lane = U.clamp((this.lane != null ? this.lane : 0.6) + U.rand(-0.45, 0.45), 0.04, 1); }
      if (lane != null) this.tLane = U.clamp(lane, 0, 1); else if (G.isle && !this.isleSpot && Math.random() < 0.5) this.tLane = U.clamp((this.lane != null ? this.lane : 0.3) + U.rand(-0.3, 0.3), 0.05, 0.95); else if (!this.surf && PP.scene && PP.scene.active() && Math.random() < 0.6) this.tLane = U.clamp((this.lane != null ? this.lane : 0.75) + U.rand(-0.35, 0.35), 0.15, 1);
      this._herdGoal=!!vz && this.d.wild && this.action==='eco' && this.taskStart===G.t && G.pets.length>1 && !PP.scene.inside?.();
      this._herdSpawn=this._herdGoal && (this._deskScene!==PP.scene.view() || G.t-this._deskSeen>.5);
      return () => this.target == null;
    }

    // 往目标挪一步：竖着的小场景里左右和前后一起走（匀速，斜着走也一样快）
    mv(dx, step, vd) {
      if (!vd || this.tLane == null) { this.x += Math.sign(dx) * Math.min(Math.abs(dx), step); return; }
      const l0 = this.lane != null ? this.lane : 0.75, dy = (this.tLane - l0) * vd, dist = Math.hypot(dx, dy), f = Math.min(1, step / Math.max(0.001, dist));
      this.x += dx * f; this.lane = l0 + (this.tLane - l0) * f;
    }
    // 按每帧实际跨过的腾空时间移动，最后一小跳收短、降低，等脚落地才交给下一段行为。
    // 在落地点按住或中断时可直接让位给交互，不留上一跳的相位。
    advanceHop(dx, distance, speed, dt, vd) {
      const T=this.sp.hopT*(this.running?.75:1)*(this.calm?1.4:1), free=.62;
      const stride=speed*T*free*1.6;
      let left=dt/T,u=this.hopP%1||0;
      this.hopScale??=1;
      while(left>1e-7) {
        if(u===0){
          if(distance<3)break;
          if(Math.abs(dx)>1)this.facing=dx<0?-1:1;
          this.hopScale=Math.min(1,distance/stride);
        }
        const next=Math.min(1,u+left);
        const drift=(Math.min(next,free)-Math.min(u,free))*stride*this.hopScale/free;
        if(drift>0){
          this.mv(dx,drift,vd);
          dx=this.target-this.x;
          distance=Math.max(0,distance-drift);
        }
        if(u<free&&next>=free)this.jolt(-1.42*this.hopScale,0);
        left-=next-u;
        u=next>=1?0:next;
      }
      this.hopP=u;
      if(u<free&&u>0){
        const k=u/free;
        this.hopY=-4*k*(1-k)*this.sp.hopH*G.S*.5*(this.running?1.3:1)*Math.sqrt(this.hopScale);
        this.anim=k<.5?'jump':'fall';
      } else {
        this.hopY=0;this.anim='land';
      }
      this.y=this.floor+this.hopY;
    }

    // ---------- 每帧 ----------
    update(dt) {
      if (this===G.pets[0]) spaceHerd(dt);
      this.t += dt;
      if (this.inDoor && !this.gen && PP.walkingHome?.(this))return;
      if (this.inDoor && !this.gen) { this.inDoorT = (this.inDoorT || 0) + dt; if (this.inDoorT > 3) { this.inDoorT = 0; PP.petEmerge(this, this.x); } return; } // 还在电脑里，等门开
      this.inDoorT = 0;
      // 跑去别的场景玩了：时间到了再回来
      if (this.outing) { if (G.t > this.outing.until) this.outing = null; else { this.decay(dt * 0.5); return; } }
      this.decay(dt);
      if (this.bubble) { this.bubble.t += dt; if (this.bubble.t > this.bubble.dur) this.bubble = null; }
      if (this.sulk > 0) this.sulk -= dt;
      if (this.dizzy > 0) this.dizzy -= dt;
      if (this.expr && this.t > this.expr.until) this.expr = null;
      this.squash = Math.max(0, this.squash - dt * 4);
      this.updateJelly(dt);
      for (const k in this.cooldown) this.cooldown[k] -= dt;

      // 眨眼（生命感的来源之一）
      this.blinkT -= dt;
      if (this.blinkT <= 0) {
        // 桌面每秒画 30 帧，触发帧先留给半闭眼。浮岛沿用原有的计时。
        this.blinking = G.isle ? .12 - dt : .12;
        this.blinkT = U.rand(2.2, 6) * (Math.random() < 0.15 ? 0.15 : 1);
      } else if (this.blinking > 0) this.blinking = Math.max(0,this.blinking-dt);

      // 只露头：看视频模式里的那只，或者开了“只露头”的；提醒/AI 反应时会整只冒出来
      this.peek = !this.held && !this.airborne && (this.action === 'peekIdle' || (this.action === 'edgePeek' && this.edgePeek && this.edgePeek.side === 'bottom'));

      if (this.held) { this.hopY = 0; this.updateHeld(dt); return; }
      const show=!G.isle&&(this.action==='trick'||this.action==='special'||this.action==='play');
      if(show&&this._stageMotion&&G.save?.settings?.reduceMotion){
        if(!this.airborne){this.interrupt(true);this.y=this.floor;return;}
        // 落下前只停掉翻转，不取消仍在进行的重力和落点约束。
        if(this.talentJump){this.talentJump.pose='';this.talentJump.turn=null;this.transform=null;}
      }
      // 只悬停在身体上时，表演本身的移动也要能结束。名字和按钮仍可暂停。
      const crossing=show&&this.target!=null&&G.hoverPet===this&&PP.ringPet!==this&&!PP.ui?.namesPet?.(this);
      if(this.frozen&&!crossing){
        if (this.target != null) this._resume = this.target;
        this.target = null; this.hopP = 0; this.hopY = 0; this.y = this.floor;
        const performing=show&&this._resume==null;
        if (!performing && ['walk', 'run', 'jump', 'land', 'fall'].includes(this.anim)) this.anim = 'idle';
        if (!this.sleeping && (G.isle || G.save.settings.mode !== 'mini') && Math.abs(G.mouse.x - this.x) > G.S * 3) this.facing = Math.sign(G.mouse.x - this.x);
        // 悬停只暂停走动。摸完、敲完或松开滚轮后，收尾动作不等鼠标离开。
        const stationary=['petted','knead','rollPaper','poked','landing'].includes(this.action);
        if (!G.isle && this.gen && (stationary || performing)) this.tickAction(dt);
        this.updateLook(dt);
        return;
      }
      if (this._resume != null) { if (this.waitFn && this.target == null) this.target = this._resume; this._resume = null; }
      if (this.airborne) { this.hopY = 0; this.updateAir(dt); return; }
      // 换排
      if (G.isle) this.tLane = null;
      const vd = !G.isle && !G.bar && !this.surf && PP.scene && PP.scene.vdepth && G.pets.includes(this) ? PP.scene.vdepth() : 0;
      if (vd && this.target == null) this.tLane = null;
      if (this.tLane != null && !vd) { const d = this.tLane - (this.lane != null ? this.lane : 0.75); if (Math.abs(d) < 0.01 || this.target == null) { this.lane = this.target == null ? this.lane : this.tLane; if (this.target == null) this.tLane = null; } else { let rate = 0.9; if (G.isle && this.target != null) { const left = Math.abs(this.target - this.x), sp0 = (this.running ? this.sp.run : this.sp.speed) * G.S / 2 * 1.8; rate = Math.max(0.9, Math.abs(d) * sp0 / Math.max(6, left)); } this.lane = (this.lane != null ? this.lane : 0.75) + Math.sign(d) * Math.min(Math.abs(d), dt * rate); } }
      const floor = this.floor;

      // 走路
      if (G.isle && this.iw && PP.isle) { PP.isle.step(this, dt); }
      else if (this.target != null) {
        const dx = this.target - this.x;
        const spd = (this.running ? this.sp.run : this.sp.speed) * G.S / 2 * (this.dizzy > 0 ? 0.5 : 1) * (this.mood < 30 ? 0.75 : 1) * (G.isle ? 1.8 : 1);
        const sp = this.sp;
        const distance=vd&&this.tLane!=null?Math.hypot(dx,(this.tLane-(this.lane??.75))*vd):Math.abs(dx);
        const hop=!G.isle&&sp.gait==='hop'&&!this.peek;
        if (distance<3&&!(hop&&this.hopP>0&&this.hopP<.775)) {
          this.target=null; this.hopP=0; this.hopY=0;
          if(this.tLane!=null){this.lane=this.tLane; this.tLane=null;}
          this.y=this.floor;
          if(['walk','run','jump','fall','land'].includes(this.anim))this.anim='idle';
        }
        else if(hop)this.advanceHop(dx,distance,spd,dt,vd);
        else if (sp.gait === 'hop' && !this.peek) {
          // 一蹦一蹦地走：只有在空中的时候才前进
          this.facing = dx > 0 ? 1 : -1;
          const T = sp.hopT * (this.running ? 0.75 : 1) * (this.calm ? 1.4 : 1);
          this.hopP = (this.hopP || 0) + dt / T;
          const ph = this.hopP % 1;
          if (ph < 0.62) {
            const a = ph / 0.62;
            this.hopY = -Math.sin(a * Math.PI) * sp.hopH * G.S / 2 * (this.running ? 1.3 : 1);
            this.mv(dx, spd * dt * 1.6, vd);
            this.anim = a < 0.5 ? 'jump' : 'fall'; this._landed = false;
          } else {
            this.hopY = 0; this.anim = 'land';
            if (!this._landed) { this._landed = true; this.jolt(-1.4, 0); }
          }
          this.y = floor + this.hopY;
        } else {
          if (Math.abs(dx) > 1) this.facing = dx > 0 ? 1 : -1;
          const startX=this.x, startLane=this.lane ?? .75;
          this.mv(dx, spd * dt * (this.calm ? 0.7 : 1), vd);
          // 脚步跟实际走过的距离，斜行、慢走或追赶时不靠时钟原地踏步。
          if (!G.isle) {
            const travel=Math.hypot(this.x-startX, vd ? ((this.lane ?? startLane)-startLane)*vd : 0) / G.S;
            this.stepCycle=((this.stepCycle||0)+travel/PP.SPR.strideSpan(this.d.species,this.running))%1;
          }
          this.anim = this.running ? 'run' : 'walk';
          if (this.dizzy > 0) this.x += Math.sin(this.t * 9) * 0.8;
        }
      } else if (this.hopY) { this.hopY = 0; }
      if (!this.transit && !this.hopY && !this.airborne && !(G.isle && this.iw)) this.y = this.target != null && this.sp.gait === 'hop' ? this.y : floor;

      // 行为生成器
      if (this.gen) this.tickAction(dt);
      else this.decide();

      // 视线：看鼠标 / 看伙伴 / 看蝴蝶
      this.updateLook(dt);
      // 带着的东西
      if (this.carry) { const [hx, hy] = this.headPos; this.carry.x = hx + this.facing * 5 * G.S; this.carry.y = hy + 9 * G.S; }
    }

    tickAction(dt) {
      if(this.waitT>0){
        this.waitT-=dt;
        if(this.action==='fed'&&this.mealUntil!=null&&performance.now()>=this.mealUntil)this.waitT=0;
        if(this.waitT<=0)this.step();
      }
      else if (this.waitFn) { if (this.waitFn()) { this.waitFn = null; this.step(); } }
      else this.step();
    }

    decay(dt) {
      const m = (dt / 60) * (G.save.settings.pace || 1);
      const n = this.n, tr = this.tr;
      n.hunger -= m * 0.9 * (0.8 + tr.greedy * 0.5);
      n.thirst -= m * 1.2;
      n.bladder -= m * 0.7;
      if (this.sleeping) {
        n.energy += m * 2.6;
        n.battery += m * 1.5;
      } else {
        n.energy -= m * 0.45 * (0.7 + tr.lazy * 0.7) * (this.anim === 'run' ? 3 : 1);
        n.fun -= m * 0.9 * (0.5 + tr.playful);
        n.social -= m * 0.6 * (0.5 + tr.extro * 0.8 + tr.clingy * 0.4);
        n.battery += m * (this.partner || this.petting > 0 ? -1.2 : 1.0);
      }
      for (const k of NEED_KEYS) n[k] = U.clamp(n[k], 0, 100);
    }

    sleepiness() {
      const h = new Date().getHours();
      const base = this.sp.chrono[h];
      // 宠物会慢慢适应主人的作息：主人经常不在的时段，它更容易睡
      const ad = this.d.adapt[h] || 0;
      return U.clamp(base * 0.7 + ad * 0.3 + this.tr.lazy * 0.15, 0, 1);
    }

    // ---------- 决策：效用 AI + 随机性 ----------
    decide() {
      if (this.edgePeek) { this.run('edgePeek', PP.ACTIONS.edgePeek); return; }
      // 睡眠时间：去睡觉（场景里的会回家睡）
      if (PP.sleepTime && PP.sleepTime() && !this.sleeping && !(PP.scene && PP.scene.active() && PP.eco && PP.eco.decide(this, () => {}))) { this.run('sleep', PP.ACTIONS.sleep); return; }
      if (this.d.species === 'hedgehog' && this.curlT > 0) { this.run('curl', PP.ACTIONS.curl, this.curlT); this.curlT = 0; return; }
      const n = this.n, tr = this.tr, now = this.t;
      const sceneOn = PP.scene && PP.scene.active();
      const userActive = Date.now() - G.user.lastActive < 60000 && G.mouse.onScreen;
      const quiet = G.save.settings.quiet;
      const others = G.pets.filter((p) => p !== this && !p.held);
      const sleepy = this.sleepiness();
      const sc = [];
      const add = (name, s) => { if (s > 0.001) sc.push([name, s]); };

      const asked = this.cooldown.ask > 0 ? 0.15 : 1; // 刚要过饭没人理，先去做别的
      add('eat', n.hunger < 62 ? Math.pow((62 - n.hunger) / 62, 0.8) * 1.6 * (0.8 + tr.greedy * 0.6) * asked : 0);
      add('drink', n.thirst < 60 ? ((60 - n.thirst) / 60) * 1.6 * asked : 0);
      add('toilet', n.bladder < 38 ? ((38 - n.bladder) / 38) * 2.4 : 0);
      // 夜里是真困；白天只是偶尔打个盹，而且别人都在睡时自己更想醒着
      const napping = others.filter((o) => o.sleeping).length;
      add('sleep', (n.energy < 30 ? (30 - n.energy) / 30 * 1.6 : 0) + sleepy * sleepy * 1.5 * (n.energy < 75 || sleepy > 0.7 ? 1 : 0.25) * (sleepy < 0.7 && napping >= 2 ? 0.4 : 1) - (userActive && tr.clingy > 0.6 ? 0.2 : 0));
      add('play', n.fun < 78 ? ((78 - n.fun) / 78) * (0.4 + tr.playful) * (n.energy > 25 ? 1 : 0.2) : 0);
      add('cursor_play', !quiet && userActive && n.fun < 72 && n.energy > 30 ? ((72 - n.fun) / 72) * (0.3 + tr.playful) * [0.2, 0.6, 1, 1.2, 1.3][this.affLevel] : 0);
      add('seek_user', !quiet && userActive && n.social < 65 ? ((65 - n.social) / 65) * (0.3 + tr.clingy) * [0.2, 0.6, 1, 1.2, 1.4][this.affLevel] : 0);
      add('social', others.length && n.social < 80 && n.battery > 30 ? ((80 - n.social) / 80) * (0.35 + tr.extro) : 0);
      add('alone', n.battery < 50 ? ((50 - n.battery) / 50) * (1.5 - tr.extro) : 0);
      add('groom', 0.06 + tr.neat * 0.12);
      add('wander', 0.22 + tr.curious * 0.25);
      add('idle', 0.28 + tr.lazy * 0.25);
      add('explore', tr.curious * 0.18);
      add('bug', G.ambient.bug && !G.ambient.bug.leaving ? (0.3 + tr.curious) * (0.3 + tr.playful) * 1.3 : 0);
      add('ball', PP.findItem('ball') && n.energy > 30 && !(this.cooldown.ball > 0) ? (0.2 + tr.playful) * 0.5 : 0);
      add('treat', PP.findItem('treat', (i) => !i.carriedBy) ? 2.5 : 0);
      add('holiday_food', PP.findItem('holiday') ? 1.2 : 0);
      add('gift', this.affLevel >= 2 && n.fun > 30 && !(this.cooldown.gift > 0) && G.items.filter((i) => i.type === 'gift').length < 2 ? 0.03 * this.affLevel : 0);
      add('special', 0.06 + tr.curious * 0.05);
      add('dirty', G.items.filter((i) => i.type === 'poop').length >= 2 && tr.neat > 0.55 && !(this.cooldown.dirty > 0) ? 0.4 : 0);
      if (this.d.species === 'hamster') add('stash', PP.findItem('food', (b) => b.level > 0.4) && n.hunger > 60 && this.d.stash < 6 && !(this.cooldown.stash > 0) ? 0.15 : 0);
      if (this.d.species === 'cat') add('knock', PP.findItem('cup', (c) => !c.data.pushed) ? 0.8 : 0);
      // 物种专属
      const spc = this.d.species, near = others.length;
      if (spc === 'chick' && near) add('follow', 0.35 + tr.clingy * 0.4);
      if (spc === 'frog' || spc === 'duck' || spc === 'capybara') add('soak', PP.findItem('water', (w) => w.level > 0.2) && !(this.cooldown.soak > 0) ? (spc === 'capybara' ? 0.5 : 0.35) : 0);
      if (spc === 'pig') add('root', !(this.cooldown.root > 0) && n.energy > 25 ? 0.4 : 0);
      if (spc === 'hedgehog') add('forage', !(this.cooldown.forage > 0) && n.energy > 25 ? 0.25 : 0);
      if (spc === 'chick' || spc === 'duck') add('peck', 0.3);
      // 场景里：吃喝拉撒睡都按各自的习性来（去哪儿吃、回家睡、躲雨……见 eco.js）
      if (sceneOn && PP.eco) {
        for (let i = sc.length - 1; i >= 0; i--) if (['eat', 'drink', 'toilet', 'sleep', 'dirty', 'soak', 'root', 'forage', 'peck', 'stash', 'wander', 'explore', 'knock'].includes(sc[i][0])) sc.splice(i, 1);
        if (PP.eco.decide(this, add)) return;
      }
      // 工作的时候：不来找你、不追鼠标
      if (PP.F && PP.F.working && PP.F.working()) for (let i = sc.length - 1; i >= 0; i--) if (['cursor_play', 'seek_user', 'bug', 'special'].includes(sc[i][0])) sc.splice(i, 1);
      // 动作风格：不会的就不做（花园鳗不会跑来跑去，鲨鱼不会追球……）
      const no = PP.MOTION_NO && PP.MOTION_NO[PP.motionOf(this.d.species)];
      if (no && no.length) for (let i = sc.length - 1; i >= 0; i--) if (no.includes(sc[i][0])) sc.splice(i, 1);
      if (!sc.length) add('idle', 1);
      const roam = this.sp.roam != null ? this.sp.roam : 1;
      for (const it of sc) if (['wander', 'explore', 'play', 'special'].includes(it[0])) it[1] *= roam;
      if (this.sulk > 0) { sc.length = 0; add('alone', 1); add('idle', 0.5); }
      // 乖乖待着 / 工作模式：只做吃喝拉撒睡和原地的小动作，不乱跑不乱跳
      if (quiet) { sc.length = 0; add('idle', 1); } // 工作模式：原地待着，只跟着你的打字、滚动、鼠标做动作
      else if (this.calm) {
        const keep = new Set(['eat', 'drink', 'toilet', 'sleep', 'idle', 'groom', 'treat', 'holiday_food', 'peck']);
        for (let i = sc.length - 1; i >= 0; i--) if (!keep.has(sc[i][0])) sc.splice(i, 1);
        add('idle', 0.6);
      }

      // 平方放大紧急需求，同时保留随机性
      const choice = U.weighted(sc.map(([a, s]) => [a, s * s + 0.02]));
      if (choice === 'eco' && this._ecoNext) { this.run('eco', PP.ACTIONS.eco, this._ecoNext); this._ecoNext = null; return; }
      const A = PP.ACTIONS[choice] || PP.ACTIONS.idle;
      this.run(choice,A);
      // 只给自动决定的玩耍让位。点击、拖拽或交互要求的动作仍由自己收尾。
      if(choice==='play'&&this.action===choice&&!G.isle)this._autoPlay=true;
    }

    // 只接收按键节拍。连续快打合并为可读的左右拍，停下时两爪离开键盘。
    keyBeat(now) {
      if (this.lastBeat != null && now >= this.lastBeat && now - this.lastBeat < 96) return;
      this.lastBeat = now;
      this.leftBeat = !this.leftBeat;
      this.jolt(-.55, this.leftBeat ? -.95 : .95);
    }
    get keyPhase() {
      if (this.anim !== 'type' || this.lastBeat == null) return undefined;
      return (this.leftBeat ? 0 : 2) + (Date.now() - this.lastBeat < 86 ? 1 : 0);
    }
    // 行为已经可以交还控制，画面仍给最后一只脚和尾尖一点收势的时间。
    settleStride(dt) {
      const run=this.anim==='run',walking=this.target!=null&&(run||this.anim==='walk');
      const id=this.d.species, soft=(PP.SPR.STAND_IDLE.has(id)||PP.SPR.greets(id)===1||id==='chick'||id==='duck'||id==='penguin'||id==='bat'||id==='camel')&&!this.held&&!this.transit&&!this._backView&&!this.peek&&
        !this.sleeping&&!this.transform&&!G.save.settings.reduceMotion&&this.petting<=0;
      if(!soft||(!walking&&this.anim!=='idle'&&this.anim!=='sit')){
        this.deskTravel=null;
        return;
      }
      let walk=this.deskTravel;
      if(walking){
        if(!walk||walk.facing!==this.facing||walk.run!==run)
          walk=this.deskTravel={facing:this.facing,run,move:0};
        walk.cycle=this.stepCycle||0;
        walk.move=Math.min(1,walk.move+dt/(run?.112:.174));
      }else if(walk){
        walk.move=Math.max(0,walk.move-dt/(walk.run?.294:.239));
        if(!walk.move||walk.facing!==this.facing)this.deskTravel=null;
      }
    }

    // 光标刚好停在脸旁时才试探一次。鼠标不必点击，动作不抢活动、推送或按键。
    noticePointer(E,now,allowed) {
      const M=G.mouse,S=G.S*(this.scaleMul||1);
      const dx=(M.x-this.x)/S, high=(this.y-M.y)/S;
      const age=now-M.lastMove,near=Math.abs(dx),side=dx>0?1:-1;
      const inside=near>=10.5&&near<=19.5&&high>=6&&high<=23;
      if(!inside&&(near>23||near<6||high>27||high<2||!M.onScreen))E.responded=0;
      if(!allowed||this.held||this.airborne||this.transit||this.doorBusy()||this.bubble?.kind==='remind'||
         this.petting>0||this.carry||this.transform||this.peek||this.target!=null||this._resume!=null||
         (this.anim!=='idle'&&this.anim!=='sit')||G.bar||G.uiDrag||G.editing||G.user?.typing||
         PP.ui?.modalOpen?.()||PP.ringPet||M.down||!M.onScreen){
        E.greet=null;
        return;
      }
      if(E.greet){
        const g=E.greet;
        g.t=(this.t-g.at)/g.span;
        if(g.t>=1||g.t<0||side!==g.side||near>26||high>32||high<1)E.greet=null;
        return;
      }
      if(!inside||this.facing!==side||age<115||age>675||E.responded===side||this.t<(E.calmAt||0))return;
      // 先看，一爪挪出、远端留出一点空白，免得主角挪到光标下面吞掉下一次点击。
      const kind=PP.SPR.greets(this.d.species);
      if(!kind||(kind===1&&near<15.36)||(kind!==1&&near<16.72)||(this._stamp&&this.hit(M.x,M.y)))return;
      E.greet={side,t:0,at:this.t,high,span:kind===1?.88:kind===3?1.23:1.08,
        x:Math.min(12.91,near-5.19),y:Math.min(22.45,Math.max(18.46,30.5-high))};
      E.responded=side;E.calmAt=this.t+3.7;
    }

    updateLook(dt) {
      // 先看正在做的事，再看手指与同伴。专注时保留有目的的注视，空闲时不四处追逐。
      const S = G.S;
      let tx = null, ty = null;
      const [hx, hy] = this.headPos;
      const mini = !G.isle && G.save?.settings.mode === 'mini';
      const now = Date.now();
      const E = this.eyeS || (this.eyeS = { x:0,y:0,vx:0,vy:0,gx:0,gy:0,next:0 });
      const desk=!G.isle&&!this.d.wild, working=desk&&(G.save?.settings.quiet || PP.F?.hushed?.());
      const typing=desk&&this.anim==='type'&&this.lastBeat!=null&&now-this.lastBeat<320;
      const meal=!G.isle&&(this.anim==='eat'||this.anim==='drink');
      const attending=mini&&!this.sleeping&&this.petting<=0&&G.mouse.onScreen&&now-G.mouse.lastMove<(working?1400:4200);
      if (typing || meal) {
        // 眼球先跳到落键处，连击时盯住键区，避免每秒水平翻动十次。
        if(typing&&E.beat!==this.lastBeat) {
          E.quick=this.lastBeat>E.beat&&this.lastBeat-E.beat<180;
          E.beat=this.lastBeat;
        }
        E.gx=typing&&!E.quick?(this.leftBeat?-.59:.59):0;
        E.gy=typing?.95:.85;
        E.turn=0;E.glance=false;
        if(typing) {
          const a=1-Math.exp(-65*dt);
          E.x+=(E.gx-E.x)*a;E.y+=(E.gy-E.y)*a;E.vx=0;E.vy=0;
        }
      } else if (attending) { tx = G.mouse.x; ty = G.mouse.y; }
      else if (!G.isle&&this.target!=null&&(this.anim==='walk'||this.anim==='run')) {
        tx=this.target;ty=hy+Math.min(3*S,Math.abs(this.target-hx)*.18);
      }
      else if (this.partner) { tx = this.partner.x; ty = this.partner.headPos[1]; }
      else if (!working && G.ambient.bug && Math.abs(G.ambient.bug.x - this.x) < 300 && this.tr.curious > 0.4) { tx = G.ambient.bug.x; ty = G.ambient.bug.y; }
      else if (!working && G.mouse.onScreen && now - G.mouse.lastMove < 8000) {
        if (Math.hypot(G.mouse.x - hx, G.mouse.y - hy) < 900) { tx = G.mouse.x; ty = G.mouse.y; }
      }
      if (tx != null) {
        const dx = tx - hx, dy = ty - hy, d = Math.hypot(dx, dy) || 1;
        // 离得越远眼珠越靠边；很近时几乎居中（像在盯着你看）
        const k = Math.min(1, d / (60 * S / 2));
        E.gx = (dx / d) * k * 1.15; E.gy = (dy / d) * k * 1.15;
        if (mini) {
          // 先看、停半拍、再转身。掠过鼻尖或短暂折返不反复翻转。
          if (attending && this.target == null && Math.abs(dx) > 13*S &&
              this.facing !== Math.sign(dx) && ['sit','idle','lie'].includes(this.anim)) {
            E.turn = (E.turn || 0) + dt;
            if (E.turn >= (working?.41:.19)) {
              this.facing = Math.sign(dx);
              if(!working)this.jolt(-1.35, this.facing * 3);
              E.turn = 0;
            }
          } else E.turn = 0;
        } else if (!this.target && Math.abs(dx) > 60 * S && this.anim !== 'sleep' && Math.random() < dt * 0.5) this.facing = Math.sign(dx);
      } else if (!typing&&!meal&&working) {
        E.gx=E.gy=E.turn=0;
        E.glance=false;
      } else if (!typing&&!meal) {
        // 没东西可看：隔一会儿扫一眼别处
        E.turn = 0;
        E.next -= dt;
        if (mini && E.next <= 0 && !this.sleeping && this.anim === 'idle') {
          // 待机短扫视后回正，与尾巴和眨眼错开。
          if (E.glance) { E.gx = E.gy = 0; E.next = U.rand(1.6, 3.4); }
          else { E.gx = Math.random() < .5 ? -1 : 1; E.gy = -.55; E.next = U.rand(.42, .85); this.tvs += E.gx * 4; }
          E.glance = !E.glance;
        }
        if (E.next <= 0) { E.next = U.rand(0.8, 3.5); const a = Math.random() * Math.PI * 2, r = Math.random() < 0.4 ? 0 : U.rand(0.5, 1.1); E.gx = Math.cos(a) * r; E.gy = Math.sin(a) * r * 0.7; }
      }
      // 眼球弹簧：快速但有一点点过冲，转动看起来是“滑”过去的
      // 分小步积分：一帧太长时弹簧不会“炸掉”（以前卡顿时眼珠会飞出去，画图卡死）
      const k = 160, c = 20, n = Math.ceil(dt / 0.012), h = dt / n;
      for (let i = 0; i < n; i++) {
        E.vx += (k * (E.gx - E.x) - c * E.vx) * h; E.vy += (k * (E.gy - E.y) - c * E.vy) * h;
        E.x += E.vx * h; E.y += E.vy * h;
      }
      if (!isFinite(E.x) || !isFinite(E.y)) { E.x = E.y = E.vx = E.vy = 0; }
      E.x = U.clamp(E.x, -1.5, 1.5); E.y = U.clamp(E.y, -1.5, 1.5);
      this.look = [E.x, E.y];
      // 极简桌面先转眼珠，视线稳定后头和颈再跟进一格。轻扫、敲键或抚摸时让位。
      if (mini && !this.d.wild) {
        this.settleStride(dt);
        const occupied=working&&(PP.F?.working?.()||PP.F?.pomo?.phase==='focus');
        this.noticePointer(E,now,!this.deskTravel&&attending&&!occupied&&!G.save.settings.reduceMotion&&!typing&&!meal);
        const trace=attending && !this.peek && !this.transform && this.target==null &&
          (this.anim==='idle'||this.anim==='sit') && !G.save.settings.reduceMotion;
        const lag=1-Math.exp(-dt*(working?7:10));
        E.tiltX=(E.tiltX||0)*(1-lag)+(trace?E.x*lag:0);
        E.tiltY=(E.tiltY||0)*(1-lag)+(trace?E.y*lag:0);
        const start=working ? .63 : .56;
        E.headX=Math.abs(E.tiltX)>(E.headX ? .34 : start)?Math.sign(E.tiltX):0;
        E.headY=Math.abs(E.tiltY)>(E.headY ? .34 : start)?Math.sign(E.tiltY):0;
      }else if(E.greet||this.deskTravel){
        E.greet=null;this.deskTravel=null;
      }
    }

    // ---------- 被拎起来 ----------
    pickUp() {
      if (this.doorBusy()) { this.inDoor = false; this.doorClip = null; this.y = G.ground; }
      this.surf = null; this.wade = 0; this.sinkOut = 0; this.transit = false;
      // 把躲着的小家伙拖出来：它就不再躲了（之前没清掉，放手后又缩回去）
      this.grabPeek = this.edgePeek ? this.edgePeek.side : null; // 是不是从躲着的地方被拖出来的
      this.edgePeek = null; this.peek = false;
      this.grabAt = [G.mouse.x, G.mouse.y]; this.liftBox = [G.mouse.x, G.mouse.x, G.mouse.y];
      this.interrupt(true);
      this.held = true; this.airborne = this.thrown = false; this.anim = 'held';
      this.heldT = 0; this.shake = 0; this.lastVx = 0;
      this.gripAt = performance.now(); this.heldSwing = this.heldSpeed = this.stretch = 0;
      if(!G.isle){this.look=[0,0];this.eyeS=null;this.expr=null;}
      this.struggle = this.d.trust < 30 || (this.tr.timid > 0.7 && this.affLevel < 2);
      this.liftFrom = this.y; this.jolt(2.5, 0);
      if (this.struggle) this.line('heldDislike'); else if (U.chance(0.4)) this.line('heldLike');
      this.count('held');
    }
    syncGrip() {
      const M=G.mouse, S=G.S*(this.scaleMul||1);
      const a=!G.isle&&this._headPose==='held'&&this._head;
      // 长耳、长颈、软体动物的眼高不同。抓点在两眼正上方，四肢独立摆动。
      this.x=M.x+(a?(16-a[0])*S:0);
      this.y=M.y+(a?32.5-a[1]:21)*S;
      if (this.liftBox) {
        const b=this.liftBox;
        b[0]=Math.min(b[0],M.x); b[1]=Math.max(b[1],M.x); b[2]=Math.min(b[2],M.y);
      }
    }
    gripMotion() {
      // 桌面没有持续的 mousemove 心跳。松手的力度随末次真实移动的时间衰减。
      if(this.gripAt==null)return 1;
      const t=U.clamp((performance.now()-this.gripAt-28)/78,0,1);
      return 1-t*t*(3-2*t);
    }
    updateHeld(dt) {
      this.heldT += dt;
      this.syncGrip();
      const M=G.mouse, S=G.S, power=this.gripMotion(), vx=M.vx*power, vy=M.vy*power;
      // 胸口先移，脚爪和尾巴慢一拍。稳住后只留自重，向上时也不把躯干拉成一条线。
      const calm=!G.isle&&G.save?.settings.reduceMotion;
      const stretch=calm?.17:.18+U.clamp(-vy/(1400*S),-.14,.29);
      this.stretch+=(stretch-this.stretch)*(1-Math.exp(-dt*11));
      const target=calm?0:U.clamp(-vx/(160*S),-3.2,3.2);
      for(let rest=dt;rest>0;rest-=.01){
        const h=Math.min(.01,rest);
        this.heldSpeed+=(305*(target-this.heldSwing)-20*this.heldSpeed)*h;
        this.heldSwing+=this.heldSpeed*h;
      }
      if(Math.abs(vx)>400) {
        if (this.lastVx && Math.sign(vx)!==Math.sign(this.lastVx)) this.shake++;
        this.lastVx=vx;
      }
      this.shake = Math.max(0, this.shake - dt * 1.5);
      if (this.shake > 6) {
        this.dizzy = 6; this.shake = 0;
        this.say(U.pick(PP.LINES.dizzy));
        PP.events.found('dizzy');
        this.d.trust = Math.max(0, this.d.trust - 3);
      }
      if (this.heldT > 6 && !this.struggle && this.affLevel < 3) { this.struggle = true; this.line('heldDislike'); }
      this.anim = 'held';
      this.eyes = this.dizzy > 0 ? 'dizzy' : this.struggle ? 'strain' : this.affLevel >= 2 ? 'happy' : 'wide';
      this.mouth = this.struggle ? 'open' : 'w';
      if (G.isle) this.facing = vx > 50 ? 1 : vx < -50 ? -1 : this.facing;
      else if(!this.struggle && this.dizzy<=0) {
        // 刚被抱起先睁圆眼，随后看向手指。熟悉的伙伴会短暂眯眼。
        const familiar=this.affLevel>=2;
        this.eyes=this.heldT<.16?'wide':familiar&&this.heldT<.38?'happy':'open';
        this.look[0]=-this.heldSwing*.2;
        this.look[1]=this.heldT<.14?0:-.68;
      }
    }
    drop(vx, vy, cancelled=false) {
      const power=cancelled?0:this.gripMotion();
      vx*=power; vy*=power;
      this.syncGrip();
      this.x=U.clamp(G.mouse.x,0,G.W);
      this.struggle=false; this.stretch=this.heldSwing=this.heldSpeed=0;
      // 拖到屏幕最下面 / 最边上放手：它就躲在那儿只露个头（探索玩法）
      // 只有真的把它从别处拖到边上才算（从边上把它拖出来、在边上附近放手，不会又缩回去）
      // 以前要求“抓起来的位置离底边 60 像素以上”：极简模式里它本来就站在任务栏上，抓它下半身就永远躲不进去。
      // 现在只排除一种情况：它本来就躲在这条边，被拖出来又在原地附近放手
      const M = G.mouse, b = this.liftBox || [M.x, M.x, 0], gp = this.grabPeek;
      const edge = M.y >= G.H - 8 && !(gp === 'bottom' && b[2] > G.H - 60) ? 'bottom' : M.x <= 8 && !(gp === 'left' && b[1] < 60) ? 'left' : M.x >= G.W - 8 && !(gp === 'right' && b[0] > G.W - 60) ? 'right' : null;
      if (!cancelled && edge && !(G.save && G.save.settings.mode === 'full')) { this.held = false; this.airborne = false; this.vx = this.vy = 0; this.y = this.floor; this.edgePeek = { side: edge, since: G.t }; if (edge !== 'bottom') this.x = edge === 'left' ? 4 * G.S : G.W - 4 * G.S; this.interrupt(true); return; }
      this.held = false; this.airborne = true;
      this.vx = U.clamp(vx, -1400, 1400) * 0.6; this.vy = U.clamp(vy, -1200, 1200) * 0.6;
      this.fallFrom = this.y; this.stretch = 0; this.thrown = true;
      this.anim = 'fall';
      if (Math.abs(vx) > 900 || vy < -900) { this.d.trust = Math.max(0, this.d.trust - 2); }
    }
    updateAir(dt) {
      const gravity=this.talentJump?.lift??1;
      this.vy+=2000*dt*gravity;
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.fallFrom = Math.min(this.fallFrom, this.y);
      const talent=this.talentJump;
      const tossed=this.thrown&&!G.isle, scale=G.S*(this.scaleMul||1);
      const rim=tossed?Math.min(G.W*.5,Math.max(20,18*scale)):20;
      if (this.x < rim) { this.x = rim; this.vx = Math.abs(this.vx) * 0.5; }
      if (this.x > G.W - rim) { this.x = G.W - rim; this.vx = -Math.abs(this.vx) * 0.5; }
      this.anim = this.vy < 0 ? 'jump' : 'fall';
      if(talent&&!this.thrown){
        const {v,pose,from,to}=talent;
        // 以速度确定顶点。大步长跨过零时也只转一次，横向不越过已经选好的落点。
        const u=U.clamp((1+this.vy/v)*.5,0,1);
        if(!G.isle){
          this.x=from+(to-from)*u;
          // 才艺以起落时长计相位。积分用这一步的平均速度，让不同刷新率都能在最后一帧转正。
          this.y-=1000*dt*dt*gravity;
          this.fallFrom=Math.min(this.fallFrom,this.y);
        }
        if(pose==='turn'&&u>=.31&&!talent.turned){this.facing=-this.facing;talent.turned=true;}
        if(pose==='dive'&&G.isle&&u>=.5)this.transform='flipV';
        if(!G.isle&&(pose==='flip'||pose==='dive')){
          const dive=pose==='dive',v=U.clamp((u-.26)/.59,0,1);
          talent.turn=dive?1.58*this.facing*v*v*(3-2*v):-4*this.facing*u;
          const side=talent.turn>0,rot=Math.abs(talent.turn);
          this.transform=!rot?null:rot<1.5?(side?'rotR':'rotL'):rot<=2.5?'flipV':side?'rotL':'rotR';
          if(this.transform)this.anim='crouch';
        }
      }else if(this.vy>300)this.eyes='wide';
      const fl = this.floor;
      // 贴近顶边向上甩，或拖到窗外失焦，不能让整只伙伴飞出桌面。
      if(tossed||(!G.isle&&talent)) {
        const top=Math.min(fl,Math.max(35,this._stamp?.extent?.top||0)*scale);
        if(this.y<top){
          this.y=top;
          this.fallFrom=Math.max(top,this.fallFrom);
          if(this.vy<0)this.vy*=-.2;
        }
      }
      if (this.y >= fl) {
        const h = fl - this.fallFrom;
        this.y = fl; this.airborne = false; this.vx = 0; this.vy = 0;
        if(talent&&!G.isle){
          this.x=talent.to;talent.turn=null;
          this.transform=talent.pose==='dive'?'buried':null;
          if(this.transform==='buried')this.eyes='closed';
        }
        this.squash=0;
        this.jolt(-Math.min(7,1.5+h/70),talent?this.facing*1.1:(Math.random()-.5)*6);
        PP.puff(this.x, this.y, 4);
        if (!this.thrown) { this.anim = 'idle'; return; }
        this.thrown = false;
        if (h > 160 * G.S / 2) {
          if (this.d.species === 'cat') {
            this.run('landing', PP.ACTIONS.perfectLanding);
          } else this.run('landing', PP.ACTIONS.flop, h);
        } else {
          this.run('landing', PP.ACTIONS.land);
        }
      }
    }

    /* 0.38：当前这一帧的像素（给浮岛里的 3D 形象用：把它「吹鼓」成立体的） */
    frameBuf() {
      let eyes = this.eyes, mouth = this.mouth;
      if (this.expr) { eyes = this.expr.eyes || eyes; mouth = this.expr.mouth || mouth; }
      if (this.dizzy > 0 && !this.sleeping) eyes = 'dizzy';
      if (this.blinking > 0 && (eyes === 'open' || eyes === 'wide' || eyes === 'angry')) eyes = this.blinking > 0.09 || this.blinking < 0.03 ? 'sleepy' : 'closed'; // 眨眼：半闭→闭→半闭
      const hol = PP.holiday();
      const hat = this.hat || this.d.outfit || (hol && hol.hat) || null;
      const buf = PP.SPR.drawPet({
        species: this.d.species, pal: this.pal, coatKey: this.d.shiny && !this.d.coatOverride ? 'shiny' : this.d.coat, facing: this.facing, anim: this.anim, t: this.t,
        eyes, mouth, look: this.look, keyPhase: this.keyPhase, blush: this.blush || this.petting > 0, ears: this.ears, wag: this.wag,
        hat, cheeks: this.cheeks, squash: this.squash, stretch: this.stretch, struggle: this.struggle,
        transform: this.transform, lop: this.d.lop,
        jelly: { sy: 1 + this.jy, sx: 1 - this.jy * 0.55, skew: this.jsk + (this.purr > 0 ? Math.sin(this.t * 55) * 0.25 : 0), sway: this.tsw },
        heat: this.heat || 0, hunting: this.hunting, custom: this.d.custom || null,
        scene: !this.held && G.save && (G.isle || (G.save.settings.mode === 'band' && !G.save.settings.sceneHidden)),
        vyaw: PP.VOX && PP.VOX.has(this.d.species) ? PP.VOX.yawFor(this) : null, petting: this.petting, back: !!this._backView,
      });
      return buf;
    }
    // ---------- 渲染 ----------
    render(ctx) {
      if (this.inDoor || this.outing || this.inDen || this.isleHide) return;
      if (G.isle && this._3d && !this.held) return; // 浮岛里已经按 3D 画在场景里了
      const S = G.S;
      let eyes = this.eyes, mouth = this.mouth;
      if (this.expr) { eyes = this.expr.eyes || eyes; mouth = this.expr.mouth || mouth; }
      if (this.dizzy > 0 && !this.sleeping) eyes = 'dizzy';
      eyes = PP.SPR.blinkEyes(eyes,this.blinking);
      const hol = PP.holiday();
      const hat = this.hat || this.d.outfit || (hol && hol.hat) || null;
      const pose = this.touchPose, age = pose ? this.t - pose.start : 1;
      const stroke = age>=0 && age<.48 && !this.held && !this.sleeping && !G.isle ? Math.sin(age/.48*Math.PI) : 0;
      const glance=!G.isle && G.save?.settings.mode==='mini' && !this.sleeping && !this.petting && this.eyeS;
      const bow=glance&&this.loosen&&this.anim==='stretch'&&!G.save.settings.reduceMotion?this.loosen:null;
      const stretchAt=bow?Math.min(1,Math.max(0,(this.t-bow.at)/bow.span)):null;
      const eelPose=!G.isle&&this.d.species==='gardeneel'?(this._eelPose||={}):null;
      if(eelPose)eelPose.beat=this.lastBeat;
      if(bow&&!this.expr&&!this.dizzy){
        eyes=stretchAt<.17||stretchAt>.68?(stretchAt>.88?'open':'sleepy'):'closed';
        mouth=stretchAt<.23?'w':stretchAt<.32?'o':stretchAt<.59?'open':stretchAt<.69?'o':'w';
      }
      const buf = PP.SPR.drawPet({
        species: this.d.species, pal: this.pal, coatKey: this.d.shiny && !this.d.coatOverride ? 'shiny' : this.d.coat, facing: this.facing, anim: this.anim, t: this.t,
        // 32 像素的小档在 200% 屏也能显示 64 个点，低密度屏保留独立小稿避免隔格丢线。
        miniDetail:!G.isle&&G.save?.settings.mode==='mini'&&S*(this.scaleMul||1)*(window.devicePixelRatio||1)>=2,
        burrowRise:this.burrowRise??this.hideFraction,eelRoll:this.eelRoll,specialStroke:!G.isle?this.talentBeat:null,
        eelPose,
        hopCycle:this.target!=null&&this.sp.gait==='hop'&&!this.airborne&&!this.held?this.hopP:null,
        hopFast:this.running,
        stepCycle: this.target!=null||this.transit&&this.doorClip ? this.stepCycle : null, stroke, strokeDir:pose?.dir, strokeHead:pose?.head,
        steady:this.anim==='type' && (this.eyeS?.quick || G.save?.settings.quiet || PP.F?.hushed?.()),
        atBowl:this.d.wild || (this.anim==='eat'||this.anim==='drink') && (this.action==='holiday_food'||this.action==='stash'||this.action==='treat'||this.action==='eco'),
        eyes, mouth, look: this.look, keyPhase: this.keyPhase, keyAge: this.lastBeat == null ? null : Date.now()-this.lastBeat, blush: this.blush || this.petting > 0, ears: this.ears, wag: this.wag,
        swing: this.held && !G.isle ? this.heldSwing : 0,
        greeting:glance?.greet, deskTravel:glance&&this.deskTravel,
        stretchAt, fromNap:bow?.waking,
        headX:glance?.headX,headY:glance?.headY,
        flying: !G.isle && this.flying && ['special','trick','play'].includes(this.action) && (this.wingAt==null||!G.save?.settings?.reduceMotion),
        wingTime: !G.isle&&this.flying&&this.wingAt!=null&&!G.save?.settings?.reduceMotion?Math.min(1,Math.max(0,(this.t-this.wingAt)/1.2)):null,
        hang: !G.isle && (this.hang || this.surf?.hang),
        rolling: !G.isle && this.anim==='roll' && this.action!=='rollPaper',
        pawStep: this.pawStep || 0,
        hat, cheeks: this.cheeks, squash: this.squash, stretch: this.stretch, struggle: this.struggle,
        transform: this.transform,quarter:this.talentJump?.turn??this.leanTurn,sky:!!this.talentJump,
        pounceLift:this.pounceLift,pounceTime:this.transform==='buried'&&this.pounceAt!=null?Math.max(0,this.t-this.pounceAt):0,
        bounds:!G.isle&&(this.transform||this.action==='special'||this.action==='trick'||this.action==='play')?
          [this.x/S,(G.W-this.x)/S,this.y/S]:null, lop:this.d.lop,
        jelly: { sy: 1 + this.jy, sx: 1 - this.jy * 0.55, skew: this.jsk + (this.purr > 0 ? Math.sin(this.t * 7) * 0.11 : 0), sway: this.tsw },
        heat: this.heat || 0, hunting: this.hunting, custom: this.d.custom || null,
        scene: !this.held && G.save && (G.isle || (G.save.settings.mode === 'band' && !G.save.settings.sceneHidden)),
        vyaw: PP.VOX && PP.VOX.has(this.d.species) ? PP.VOX.yawFor(this) : null, petting: this.petting, back: !!this._backView,
      });
      this._head = buf.head || null; this._headPose = this.anim;
      if (this.held && !G.isle) this.syncGrip();
      this._stamp = !G.isle && buf.inset ? buf : null;
      if (this.d.wild && !G.isle) { this._deskScene=PP.scene?.view?.(); this._deskSeen=G.t; }
      const SS = S * (this.scaleMul || 1);
      // 只露头（沉到屏幕底下）/ 泡在水里（下半身在水下）/ 钻进洞里（慢慢沉下去）
      const sink = this.sinkPx() + (this.wade || 0) + (this.sinkOut ? this.sinkOut * 30 * SS : 0);
      const shift=pixelBias(buf.fine?SS/2:SS);
      const px=Math.round(this.x-16*SS)+shift, py=Math.round(this.y-31*SS+sink)+shift;
      const clipY = this.sinkPx() ? G.ground + 1 : this.y + 1;
      // 远离地面时只剩散影。落地后从这一帧的脚底取接触点，抬起的爪子不留影。
      if (!sink&&!this.held&&G.save&&(G.save.settings.mode!=='mini'||G.isle)) {
        const band=G.save.settings.mode==='band'&&!G.isle;
        const gy=band ? this.floor??this.y : G.ground, air=Math.max(0,gy-this.y);
        const k=Math.max(.23,1-air/(42*SS)), tall=PP.SPR.STAND_WALK.has(this.d.species);
        const rx=Math.round(((tall||this.sleeping)?11:8)*SS*k), h=Math.max(1,Math.round(SS));
        const x=Math.round(this.x), y=Math.round(gy-h*.55), prev=ctx.globalAlpha;
        ctx.globalAlpha=prev*(band?.135:.087)*k;ctx.fillStyle='#261c34';
        ctx.fillRect(x-rx,y,2*rx,h);
        ctx.fillRect(x-Math.round(rx*.81),y-h,2*Math.round(rx*.81),h);
        ctx.fillRect(x-Math.round(rx*.78),y+h,2*Math.round(rx*.78),h);
        ctx.fillRect(x-Math.round(rx*.68),y,2*Math.round(rx*.68),h);
        if (band&&buf.inset&&air<1.4*SS) {
          const row=(buf.ty+29)*buf.w;
          ctx.globalAlpha=prev*.165*k;
          let start=-1;
          for(let i=0;i<=buf.w;i++) {
            const foot=i<buf.w&&buf.d[row+i];
            if(foot&&start<0)start=i;
            if(!foot&&start>=0) {
              ctx.fillRect(Math.round(px+(start-buf.inset)*SS),y,Math.round((i-start)*SS),h);
              start=-1;
            }
          }
        }
        ctx.globalAlpha=prev;
      }
      const mudBath=!G.isle && this.wade && this.anim==='lie' && this.ecoTask?.kind==='soak';
      if (mudBath && !this.surf?.water) {
        // 旱季的小泥塘没有独立水面图层，让趴着的河马有一圈浅水和湿泥。
        const x=Math.round(this.x),y=Math.round(this.y);
        for (const [row,half,color] of [[-3,11,'#92805c'],[-2,15,'#97744e'],[-1,16,'#669592'],[0,17,'#699d95'],[1,15,'#85b8a4'],[2,11,'#cfab79']]) {
          ctx.fillStyle=color; ctx.fillRect(x-half*SS,y+row*SS,2*half*SS,SS);
        }
      }
      if (sink) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, G.W, clipY); ctx.clip(); }
      // 摸头时往掌心靠，顺背时先压低再回弹。变形以脚底为锚，像素对齐。
      if (stroke>0) {
        const k = stroke, h = Math.max(1, Math.round(SS * 22));
        const lift = Math.round(k * SS * (pose.head ? 1 : -1.6));
        ctx.save(); ctx.translate(this.x, this.y);
        const sx=1-lift/(2*h), sy=1+lift/h, skew=-pose.dir*k*(pose.head ? .09 : .04);
        buf.rub={x:this.x,y:this.y,sx,sy,skew};
        ctx.transform(sx,0,skew,sy,0,0);
        PP.SPR.blit(ctx, buf, px - this.x, py - this.y, SS);
        ctx.restore();
      } else PP.SPR.blit(ctx, buf, px, py, SS);
      if (sink) ctx.restore();
      // 水纹从身体两侧向外扩，亮边随水波衰减。游动时身后拖出第二道短波。
      if (this.wade&&(this.surf?.water||mudBath)) {
        const moving=this.anim==='walk'||this.anim==='run', prev=ctx.globalAlpha;
        const y=Math.round(this.y), h=Math.max(1,Math.round(SS)), radius=mudBath?10:7;
        for(const s of [-1,1]) {
          const aft=moving&&s!==this.facing;
          const phase=(this.t*(moving?1.7:.86)+(s<0?.22:0))%1;
          const rx=radius+Math.round(phase*(aft?9:5)), x=Math.round(this.x+s*rx*SS);
          const span=Math.round(SS*(4-phase*1.45));
          ctx.globalAlpha=prev*.38;ctx.fillStyle='#214754';
          ctx.fillRect(x-(s>0?0:span),y,span,h);
          ctx.fillStyle=mudBath?'#ffecbc':'#d7fffd';ctx.globalAlpha=prev*(1-phase)*.88;
          ctx.fillRect(x-(s>0?0:span),y-h,span,h);
          ctx.fillRect(x-s*h-(s>0?h:0),y,h,h);
          if(aft)ctx.fillRect(x+s*span-(s>0?0:2*h),y+h,2*h,h);
        }
        ctx.globalAlpha=prev;
      }
      if (this.d.shiny && Math.random() < 0.03) PP.fx({ x: this.x + U.rand(-12, 12) * S, y: this.y - U.rand(4, 26) * S, vy: -10, icon: 'sparkle', life: 0.8, s: 1 });
    }
    renderOverlay(ctx) {
      if (this.inDoor || this.outing) return;
      /* 浮岛里看不见它（在别的房间 / 别的层）：说的话也不挂在半空 */
      if (this.isleHide || this.inDen) return;
      /* 第一人称时：头顶的气泡、图标是按俯视的位置算的，会飘在画面里，先不画 */
      if (PP.fpOn && G.isle && !this._fpDraw) return;
      // 气泡 & 名字牌
      const S = G.S;
      const [hx, hy] = this.headPos;
      if (this.tongue && this.tongue.t > 0) {
        // 青蛙的舌头：从嘴里“啪”地伸出去
        const tg = this.tongue, k = Math.sin(Math.min(1, tg.t / tg.max) * Math.PI);
        const mx = this.x + this.facing * 2 * S, my = this.y - 14 * S;
        ctx.fillStyle = '#ff6f8a';
        const steps = 12;
        for (let i = 0; i <= steps; i++) { const a = (i / steps) * k; ctx.fillRect(Math.round(mx + (tg.x - mx) * a) - S / 2, Math.round(my + (tg.y - my) * a) - S / 2, S, S); }
        ctx.fillRect(Math.round(mx + (tg.x - mx) * k) - S, Math.round(my + (tg.y - my) * k) - S, S * 2, S * 2);
        tg.t -= 1 / 30;
      }
      if (this.bubble) {
        const b = this.bubble;
        const a = U.clamp(Math.min(b.t / 0.12, (b.dur - b.t) / 0.3), 0, 1);
        const pop = b.t < 0.12 ? -4 * (1 - b.t / 0.12) : 0;
        ctx.globalAlpha = a;
        const by = this.y - 34 * S * (this.scaleMul || 1) + pop + this.sinkPx() - (this.d.note ? 30 : 0);
        if (b.icon) {
          const [iw, ih] = PP.SPR.iconSize(b.icon);
          const s = Math.max(2, S);
          ctx.font = PP.FONT(12);
          const lw = b.label ? Math.ceil(ctx.measureText(b.label).width) + 6 : 0;
          const w = iw * s + 14 + lw, h = Math.max(ih * s + 12, 26);
          const pos=this.bubblePosition(hx,by,w,h,b.kind==='think');
          if (pos) {
            const [x,y]=pos;
            bubbleBox(ctx, x, y, w, h, b.kind === 'think', hx);
            PP.SPR.drawIcon(ctx, b.icon, x + 7, Math.round(y + (h - ih * s) / 2), s);
            if (b.label) { ctx.fillStyle = '#2b2a33'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(b.label, x + 7 + iw * s + 5, y + h / 2 + 1); }
          }
        } else if (b.text) {
          const notice=b.kind==='remind',lineStep=notice?21:20,margin=notice?43:25;
          ctx.font=(notice?16:15)+'px "Desktopia Ledger", "PingFang SC","Microsoft YaHei",sans-serif';
          ctx.textAlign='left';ctx.textBaseline='middle';
          // 合并长英文或中英混排时按实际字形换行。缩窗、跨屏、字体就绪后重新量。
          const max=Math.max(48,Math.min(226,G.W-margin-12)),loaded=document.fonts?.status;
          if(!b.lines||b.linesFont!==ctx.font||max!==b.wrapLimit||loaded!==b.loaded){
            const lines=[];let cur='';
            for(const ch of b.text){
              if(ch==='\n'){lines.push(cur);cur='';continue;}
              if(cur&&ctx.measureText(cur+ch).width>max){lines.push(cur);cur='';}
              cur+=ch;
            }
            if(cur)lines.push(cur);
            b.tooLong=lines.length>3;
            b.lines=lines.slice(0,3);b.linesFont=ctx.font;b.wrapLimit=max;b.loaded=loaded;
          }
          const tw=Math.max(1,...b.lines.map(l=>ctx.measureText(l).width));
          const w=Math.ceil(tw)+margin,h=11+b.lines.length*lineStep;
          const pos=notice&&b.tooLong?null:this.bubblePosition(hx,by,w,h,false);
          if(pos){
            const [x,y]=pos;
            bubbleBox(ctx,x,y,w,h,false,hx,notice);
            ctx.fillStyle='#243d50';
            b.lines.forEach((l,i)=>ctx.fillText(l,x+(notice?30:12),y+6+(i+.5)*lineStep));
          }else if(notice)PP.F?.moveReminder?.(this,b);
        }
        ctx.globalAlpha = 1;
      }
      // 右键菜单内已显示名字，避免标签从画页下面钻出来。关掉后仍按用户的名字牌偏好。
      const showName = !PP.ui?.namesPet?.(this)&&(G.save.settings.names === 'always' ||
        (G.hoverPet === this && !this.held && (G.isle || !PP.F?.hushed?.())));
      if (showName) {
        // 脚下放不下（贴着屏幕底 / 任务栏）就写在头顶上；头顶有气泡时写在气泡旁边
        const name=PP.slip(ctx,this.d.name,'name');
        let x=this.x, ly=this.y+6;
        if (!G.isle) {
          const pos=PP.F.labelPosition(this,x,name.w,name.h+2,true);
          if (!pos) return;
          [x,ly]=pos;
        } else if (ly+name.h>G.H) ly=hy-(this.bubble?40:16)*G.S;
        PP.drawPixelLabel(ctx,this.d.name,Math.round(x),Math.round(Math.max(4,ly)),name);
      }
      // 抚摸时的拟声词也要给操作环和名字让位。
      if (this._purrText) {
        const {text,born}=this._purrText,age=(performance.now()-born)/1000;
        if (G.isle || age>=1 || age<0) { this._purrText=null; return; }
        const hint=PP.slip(ctx,text,'purr');
        const pos=PP.F.labelPosition(this,hx,hint.w,hint.h+7);
        if (pos) {
          ctx.save();
          ctx.globalAlpha*=Math.min(1,(1-age)*3);
          PP.drawPixelLabel(ctx,text,pos[0],pos[1]+Math.round(6*(1-age)),hint);
          ctx.restore();
        }
      }
    }
    bubblePosition(hx,by,w,h,think) {
      if (G.isle) return [Math.round(U.clamp(hx-w/2,4,G.W-w-4)),Math.round(by-h)];
      const pos=PP.F.labelPosition(this,hx,w,h+(think?14:9));
      return pos && [Math.round(pos[0]-w/2),pos[1]];
    }
  }

  // 气泡从耳侧伸出来。与面板接手的提醒共用一枚陶铃，小字不再作像素描边。
  let bell;
  function bubbleBox(ctx,x,y,w,h,think,tx,notice=false){
    const paper=notice?'#fffaf0':think?'#f1f7f5':'#fffdf7';
    const tip=U.clamp(tx-x,14,w-14);
    ctx.save();ctx.translate(x,y);
    ctx.fillStyle=paper;ctx.strokeStyle='#32546770';ctx.lineWidth=1;
    ctx.shadowColor='#11273c39';ctx.shadowBlur=5;ctx.shadowOffsetY=2;
    const r=Math.min(16,h*.46,w*.34);
    ctx.beginPath();ctx.moveTo(r,.5);
    ctx.bezierCurveTo(w*.42,0,w*.67,0,w-r,.6);
    ctx.bezierCurveTo(w+3,.4,w+6,h-2,w-r,h-.4);
    if(!think){
      ctx.lineTo(tip+5,h-.4);ctx.quadraticCurveTo(tip+2,h+4,tip-4,h+6);
      ctx.quadraticCurveTo(tip-1,h+1,tip-6,h-.4);
    }
    ctx.lineTo(r,h-.4);ctx.bezierCurveTo(-5,h-1,-4,1,r,.5);ctx.closePath();
    ctx.fill();ctx.shadowColor='transparent';ctx.stroke();
    if(think){
      ctx.beginPath();ctx.ellipse(tip,h+4,3.5,2.8,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.arc(tip-3,h+10,1.5,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
    if(notice){
      if(!bell)bell=Array.from(new DOMParser().parseFromString(PP.littleArt('remind'),"image/svg+xml").querySelectorAll('path'),
        el=>[new Path2D(el.getAttribute('d')),el.getAttribute('fill')]);
      ctx.translate(7,Math.round(h/2)-10);ctx.scale(.625,.625);
      ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=1.55;ctx.strokeStyle='#454452';
      for(const [shape,fill] of bell){
        if(fill&&fill!=='none'){ctx.fillStyle=fill;ctx.fill(shape);}
        ctx.stroke(shape);
      }
    }
    ctx.restore();
  }

  PP.initialRel = function (a, b) {
    const pair = [a.d.species, b.d.species].sort().join('-');
    const table = { 'cat-hamster': 30, 'fox-rabbit': 30, 'hamster-penguin': 55, 'dog-penguin': 60, 'cat-dog': 40, 'chick-duck': 70, 'cat-chick': 35, 'fox-chick': 25, 'duck-frog': 55, 'frog-hedgehog': 40 };
    // 卡皮巴拉和谁都合得来
    const base = a.d.species === 'capybara' || b.d.species === 'capybara' ? 75 : table[pair] != null ? table[pair] : 45;
    return U.clamp(base + (a.tr.extro + b.tr.extro - 1) * 20 + U.rand(-8, 8), 5, 80);
  };

  PP.Pet = Pet;
})();
