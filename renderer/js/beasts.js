// 新伙伴：外形（挂在 sprites.js 的通用身体上，只画各自不一样的部分）+ 花色 + 物种资料
// 每个物种一组钩子：as（借用已有物种的画法）/ geo（调整比例）/ ears / back（身体后面）/ body / behindHead / head / coat（轮廓里的花纹）/ mouth / custom（完全自己画）
(function () {
  const PP = (window.PP = window.PP || {});
  const H = () => PP.SPR.HP;
  const X = {};
  const ear2 = (b, h, cx, cy, rx, ry, c1, c2) => { h.ell(b, cx, cy, rx, ry, c1); if (c2) h.ell(b, cx, cy + 0.4, rx * 0.5, ry * 0.5, c2); };
  // 耳根靠后，耳尖先转向声音或迎着摸头的手，休息时往下垂。
  const sideEars = (b,C,g,h,len=3.4,up=0) => {
    const down=g.ear==='down'||g.lie, {hx,hy,hrx}=g;
    for(const s of [-1,1]) {
      const x=hx+s*(hrx-1.2), y=hy-2.4-up+.8*down;
      const full=len+1.7,toward=(x-16)*s;
      const fold=g.perk&&s===g.f?Math.max(0,toward+full-13.94):0;
      const tip=x+s*(full-fold), ty=y+(down?1.4:g.listen===s?-3.2:-1.9)-fold*.61;
      const shorten=Math.min(1,fold*.39);
      h.poly(b,[[x,y-1.6],[tip,ty-.4],[tip-s*.7,ty+1.5],[x+s*1.1,y+1.5],[x,y+1]],C.base);
      h.ell(b,x+s*(1.6-shorten),y-shorten*.51,1.9,1.65,C.base);
      h.ell(b,x+s*(2.1-shorten),(ty+y)*.5+.45,1.3,.85,C.inner,true);
      b.setOn(tip-s,ty,C.light);
    }
  };
  const roundEars = (b,C,g,h,r=2,dx=5.6,dy=5.6,inner=true) => {
    for(const s of [-1,1]) {
      const fold=g.listen===s || g.ear==='down';
      const x=g.hx+s*(dx+(fold?.7:0)), y=g.hy-dy+(fold?1:g.lie?.55:0);
      ear2(b,h,x,y,r,r*(fold?.76:.95),C.base,inner?C.inner:null);
      if(r>=1.9) b.setOn(x+s*.5,y-r+1,C.light);
    }
  };
  const bellyLight = (b, C, g, h, k = 1) => h.ell(b, g.bx + g.f * 0.4, g.by + 1.2, g.brx - 2.8 * k, g.bry - 2 * k, C.light, true);
  const muzzle = (b, C, g, h, w = 3.6, hh = 2.4, dy = 3.2, col) => h.ell(b, g.hx + g.f * 0.8, g.hy + dy, w, hh, col || C.light, true);
  const thinTail = (b, C, g, h, tuft) => {
    const side = -g.f, w = Math.sin(g.t * g.wag) + (g.sway || 0);
    if (g.tailMode === 'lie') {
      const x = Math.round(g.bx + side * 4), y = Math.round(g.by + 3);
      h.rect(b, x + (side < 0 ? -6 : 0), y, 7, 1, C.base);
      if (tuft) h.ell(b, x+side*6, y-.4, 1.8, 1.2, tuft);
      return;
    }
    const x0 = Math.round(g.bx + side * (g.brx - 0.5)), y0 = Math.round(g.by - 1);
    const lift=g.track?g.track.move:0,press=Math.max(0,y0-20);
    const sway=3.37+w*.57+.73*lift+.26*press;
    const drop=Math.min(5.95-.77*lift,27.35-y0);
    for(let k=0;k<=10;k++){
      const a=k/10,arc=1-(1-a)*(1-a);
      h.ell(b,x0+side*sway*arc,y0+a*drop,.78,.81,C.base);
    }
    if(tuft){
      const x=x0+side*sway,y=y0+drop;
      h.ell(b,x,y,1.42,1.73,tuft);
      if(b.fine)h.stitch(b.fine,x-.45,y-.82,x-.72,y+.69,h.tint(tuft,.27,1),tuft);
    }
  };
  // 以额骨为根。沿角的中线逐渐收尖，角根深入头的轮廓，尖端不会在半格偏移后断掉。
  function taper(b,h,x,y,s,path,colour,band){
    let [a,c,r]=path[0];
    const lit=h.tint(colour,.47,1),shade=h.tint(colour,.36,0);
    for(let k=1;k<path.length;k++){
      const [u,v,w]=path[k],n=Math.max(1,Math.ceil(Math.hypot(u-a,v-c)*1.45));
      for(let i=0;i<=n;i++){
        const t=i/n,px=x+s*(a+(u-a)*t),py=y-(c+(v-c)*t),size=r+(w-r)*t;
        h.ell(b,px,py,size,size,colour);
      }
      if(b.fine){
        h.stitch(b.fine,x+s*(a-.38*r),y-c-.33,x+s*(u-.38*w),y-v-.22,lit,colour);
        h.stitch(b.fine,x+s*(a+.72*r),y-c+.22,x+s*(u+.7*w),y-v+.26,shade,colour);
        if(band&&k<path.length-1)h.stitch(b.fine,x+s*(u-.6*w),y-v-.2,x+s*(u+.57*w),y-v+.27,band,colour);
      }
      a=u;c=v;r=w;
    }
  }
  const ridge=[[0,0,1.37],[.54,2.31,1.25],[1.45,3.8,1.08],[2.72,5.3,.94],[4.15,6.97,.82],[4.32,8.63,.72]];
  const calf=[[0,0,1.41],[.42,1.58,1.25],[1.35,2.79,.91],[1.46,4.02,.72]];
  const ox=[[0,0,1.58],[2.14,-.12,1.28],[3.84,.81,1.12],[4.56,2.48,.98],[4.34,4.09,.728]];
  const oxNear=[[0,0,1.58],[1.36,-.033,1.28],[2.89,.974,1.11],[3.63,2.71,.98],[3.24,4.49,.737]];
  const hornSet=(b,C,g,h,shape,base,up)=>{
    for(const s of [-1,1])taper(b,h,g.hx+s*base,g.hy-up,s,g.perk&&s===g.f&&shape===ox?oxNear:shape,C.horn,shape===ridge?C.dark:null);
  };

  // ---------- 大猫们 ----------
  X.lion = {
    geo(g) { g.hrx -= 0.4; },
    ears(b, C, g, h) { if (C.mane) roundEars(b, C, g, h, 1.8, 6.4, 7.4); else roundEars(b, C, g, h, 2.1, 5.6, 5.6); },
    behindHead(b, C, g, h, p) {
      if (!C.mane) return;
      const {hy,hrx,hry,t}=g, sw=Math.sin(t*1.3)*.3;
      const hx=g.hx-g.f*(g.stand?1.63:.32);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2, r = hrx + 2.6 + (k % 2) * 1.2;
        const y = Math.min(27.5, hy + 1 + Math.sin(a) * (hry + 2.4 + (k % 2)));
        h.ell(b, hx + Math.cos(a) * r * 0.92 + sw, y, 2.4, 2.4, k % 3 ? C.mane : C.mane2);
      }
      const maneY=Math.min(hry+2.8,28.8-hy);
      h.ell(b, hx, hy + 1, hrx + 2.6, maneY, C.mane);
      // 鬃毛分成错开的两层，内缘留暗部，外层挑亮。
      for (let i=0;i<11;i++) {
        const a=i*Math.PI*2/11, x=hx+Math.cos(a)*(hrx+1.5), y=hy+1+Math.sin(a)*Math.min(hry+1.55,maneY-1.2);
        h.ell(b,x,y,1.65,1.6,C.mane2||C.base,true);
        b.setOn(x-Math.sin(a),y+Math.cos(a),C.dark);
        if(b.fine) {
          const dx=Math.sin(a)*1.14,dy=Math.cos(a)*1.14;
          h.stitch(b.fine,x+dx,y-dy,x+.77*Math.cos(a),y+.77*Math.sin(a),h.tint(C.mane2||C.base,.32,1));
          h.stitch(b.fine,x+.77*Math.cos(a),y+.77*Math.sin(a),x-dx*.44,y+dy*.44,C.mane);
        }
      }
    },
    tail(b, C, g, h) { thinTail(b, C, g, h, C.dark); },
    coat(b, C, g, h) { bellyLight(b, C, g, h); muzzle(b, C, g, h, 3.6, 2.4, 3.2); },
    mouth(b, p, g, h, mx, my) { h.rect(b, mx - 1, my - 1, 3, 1, p.pal.nose); b.set(mx, my, p.pal.nose); return false; },
  };
  X.tiger = {
    ears(b, C, g, h) { roundEars(b, C, g, h, 2.2, 5.8, 5.6); b.setOn && 0; },
    tail(b, C, g, h) {
      const side = -g.f, w = Math.sin(g.t * g.wag) + (g.sway || 0);
      if (g.tailMode === 'lie') { h.ell(b, g.bx + side * 4, g.by + 3.2, 7, 1.3, C.base); return; }
      const x0 = g.bx + side * (g.brx - 1);
      // 尾柄先转，尾梢扫出较小的回勾。向左跑也为尾梢的外边线留出两格。
      for(let k=0;k<10;k++) {
        const hook=Math.max(0,k-6), x=x0+side*(1+k*.68-hook*hook*.15+w*.08*k);
        h.rect(b,Math.max(-2,Math.min(32,Math.round(x-.75))),Math.round(g.by+3-k*.95),2,1,k>=8||k%3===1 ? C.dark : C.base);
      }
    },
    coat(b, C, g, h) {
      const { hx, hy, hry, bx, by, bry, brx, f } = g, d = C.dark, fx = hx + f * 0.8;
      bellyLight(b, C, g, h);
      h.ell(b, fx - 3.6, hy + 2.6, 2.8, 2, C.light, true); h.ell(b, fx + 3.6, hy + 2.6, 2.8, 2, C.light, true); muzzle(b, C, g, h, 3, 2.2, 3.2);
      const top = Math.round(hy - hry + 1.2);
      for (const dx of [-2, 0, 2]) { b.setOn(fx + dx, top, d); b.setOn(fx + dx, top + 1, d); } b.setOn(fx, top + 2, d);
      for (const s of [-1, 1]) for (const yy of [-1, 1.2]) { const cx = Math.round(hx + s * (g.hrx - 1)); b.setOn(cx, hy + yy, d); b.setOn(cx - s, hy + yy, d); b.setOn(cx - 2 * s, hy + yy + 0.6, d); }
      // 弓形虎纹由背脊往肋侧收束，后腿上只剩短尾纹。
      for(let i=0;i<4;i++) {
        const x=bx+f*(-brx+1.4+i*2.85),y=by-bry+(i===0?2:1);
        const n=i===1?4:i===2?3:2;
        for(let k=0;k<n;k++) {
          b.setOn(x+f*(1-k/n),y+k,d);
          if(!k)b.setOn(x,y,d);
          if(b.fine&&k===n-1) {
            h.stitch(b.fine,x+.16*f,y+.6,x-.6*f,y+1.71,d);
            h.stitch(b.fine,x+.9*f,y+.2,x+.16*f,y+1.29,h.tint(d,.26,1));
          }
        }
      }
      for(const s of [-1,1]) {
        b.setOn(hx+s*4,hy-3.25,C.light);
        b.setOn(hx+s*5,hy-3,C.light);
      }
      // 耳背的白点
      b.setOn(hx - 5.6, hy - 5.8, C.light); b.setOn(hx + 5.6, hy - 5.8, C.light);
    },
    mouth: X.lion.mouth,
  };
  X.snowleopard = {
    ears(b, C, g, h) { roundEars(b, C, g, h, 1.9, 5.4, 5.4); },
    tail(b, C, g, h) {
      const side = -g.f, w = Math.sin(g.t * g.wag * 0.6) + (g.sway || 0);
      if (g.tailMode === 'lie') { h.ell(b, g.bx + side * 3.6, g.by + 2.8, 8, 2.2, C.base); return; }
      h.ell(b, g.bx + side * (g.brx + 1.5) + w * 0.4, g.by - 1.4, 2.4, 6, C.base);
      h.ell(b, g.bx + side * (g.brx + 1.8) + w * 0.6, g.by - 6.6, 2.2, 2, C.base);
      for(const k of [-6,-3,0]){
        const x=g.bx+side*(g.brx+1.5)+w*.4;
        h.rect(b,x-1,g.by+k,3,1,C.dark,true); b.setOn(x+side,g.by+k+1,C.dark);
      }
    },
    coat(b, C, g, h) {
      const { hx, hy, bx, by, brx, bry } = g, d = C.dark;
      bellyLight(b, C, g, h); muzzle(b, C, g, h, 3.2, 2.2, 3.2);
      for (const [x, y] of [[-4.5, -3.5], [4.4, -3.2], [-6, 0.5], [6, 0.8], [0, -5]]) { b.setOn(hx + x, hy + y, d); b.setOn(hx + x + 1, hy + y, d); }
      for (const [i,j] of [[-5.2,-1.6],[-1.4,-2.9],[1.7,-1.8],[-3.2,1.6]]) {
        const x=bx+g.f*i, y=by+j;
        for(const [dx,dy] of [[-1,0],[0,-1],[1,0],[1,1],[0,1]])b.setOn(x+dx,y+dy,d);
        b.setOn(x,y,h.tint(C.base,.19,0));
        if(b.fine) {
          const u=2*x+.3,v=2*y+.7;
          h.ell(b.fine,u,v,3.26,2.77,d,true);
          h.ell(b.fine,u,v,1.82,1.58,h.tint(C.base,.19,0),true);
          b.fine.setOn(u-2,v-2,C.base);b.fine.setOn(u+2,v+1,C.base);
          h.stitch(b.fine,x+1.41,y-.97,x+1.85,y-.41,d);
        }
      }
    },
    mouth: X.lion.mouth,
  };
  X.polarbear = {
    geo(g) { g.hrx += 0.6; g.brx += 1; g.bry += 0.4; },
    ears(b, C, g, h) { roundEars(b, C, g, h, 2.3, 6, 6.4, true); },
    tail(b, C, g, h) { h.ell(b, g.bx - g.f * (g.brx - 0.4), g.by + 1, 1.6, 1.6, C.base); },
    coat(b,C,g,h) {
      const cool=h.tint(C.dark,.19,1);
      h.ell(b,g.bx-g.f*1.7,g.by+2,g.brx-3,g.bry-2,cool,true);
      for(const d of [-1,1]) {
        const x=g.hx+d*4;
        h.ell(b,x,g.hy+3,3.25,2.2,C.light,true);
        h.rect(b,x-.6,g.hy-3.8,2,1,C.dark,true);
      }
      muzzle(b,C,g,h,3.9,2.5,3.6,C.light);
    },
    mouth(b,p,g,h,mx,my) {
      h.rect(b,mx-1,my-1,3,2,p.pal.nose);
      b.set(mx-1,my-1,h.tint(p.pal.nose,.42,1));
      return false;
    },
  };

  // ---------- 狐狸家族（借用狐狸的画法） ----------
  X.arcticfox = {
    as:'fox',
    geo(g) { g.hry+=.6; g.brx+=.6; },
    // 圆短耳和厚围脖。躺下时把蓬松的尾巴搭到下巴前。
    ears(b,C,g,h) {
      const fold=g.ear==='down'||g.ear==='relax'||g.lie;
      for (const d of [-1,1]) {
        const x=g.hx+d*(g.hrx-2.8), y=g.hy-(fold?4:6.8);
        h.ell(b,x,y,2.5,3.1,C.base);
        h.ell(b,x+d*.3,y,1.2,1.9,C.inner);
        if(b.fine&&fold){
          const u=2*(x+d*.91),v=2*(y-.97);
          h.ell(b.fine,u,v,5.12,5.53,C.base);
          h.ell(b.fine,u+.44*d,v,3.06,3.33,C.dark);
          h.ell(b.fine,u+.53*d,v+.29,2.27,2.42,C.inner);
        }
      }
    },
    behindHead(b,C,g,h) {
      for (const d of [-1,1]) h.ell(b,g.hx+d*5,g.hy+3.1,4,3.6,C.light);
    },
    coat(b,C,g,h) {
      if (g.lie) {
        h.ell(b,g.bx,g.by+2,9,2.1,C.dark,true);
        h.ell(b,g.bx-g.f,g.by+1.6,8.8,1.8,C.base,true);
        h.ell(b,g.bx+g.f*6,g.by+1.6,2.8,1.6,C.light,true);
      } else if (!g.stand) {
        for (const d of [-1,1]) {
          h.ell(b,g.hx+3*d,g.hy+4.8,3,2.6,C.light,true);
          b.setOn(g.hx+4*d,g.hy+7,C.dark); b.setOn(g.hx+3*d,g.hy+8,C.dark);
        }
      }
    },
  };
  X.fennec = {
    as: 'fox',
    ears(b, C, g, h) {
      const { hx, hy, hrx } = g, dn = g.ear === 'down' ? 3 : g.ear === 'back' ? 1.6 : 0;
      for (const s of [-1, 1]) {
        h.poly(b, [[hx + s * (hrx - 2.6), hy - 2.4], [hx + s * (hrx + 3.6 + dn), hy - 13 + dn * 1.6], [hx + s * 1.6, hy - 5.4]], C.base);
        h.poly(b, [[hx + s * (hrx - 3.2), hy - 3.6], [hx + s * (hrx + 2.4 + dn), hy - 11.2 + dn * 1.6], [hx + s * 2.6, hy - 5.4]], C.inner);
      }
    },
  };

  // ---------- 有蹄子的 ----------
  X.zebra = {
    geo(g) { g.hry += 0.4; },
    ears(b, C, g, h) {
      const { hx, hy } = g, back = g.ear === 'back' || g.ear === 'down' ? 1.6 : 0;
      for (const s of [-1, 1]) { h.poly(b, [[hx + s * 2.4, hy - 5.2], [hx + s * (4.6 + back), hy - 12 + back * 2], [hx + s * 5.8, hy - 4.4]], C.base); h.poly(b, [[hx + s * 3.4, hy - 6], [hx + s * (4.6 + back), hy - 10 + back * 2], [hx + s * 5, hy - 5.4]], C.inner); }
    },
    behindHead(b,C,g,h) {
      // 直立的短鬃沿颈背生长。
      for(let k=0;k<8;k++) {
        const x=g.hx-g.f*(k+.3), y=g.hy-g.hry-2+k*k*.14;
        h.rect(b,x,y,1,5,k%3===0 ? C.muzzle : C.dark);
        b.setOn(x,y,C.light);
      }
    },
    tail(b,C,g,h) { thinTail(b,C,g,h,C.dark); },
    body(b,C,g,h) {
      const {bx,by,brx,bry,f}=g;
      // 条纹跟着后胯走弧线，接近腹线时变细，留出白肚皮。
      for (let k=0;k<6;k++) {
        const kx=-brx+1.6+k*2.66;
        for(let i=0;i<bry*1.7-(k%2)*.9;i++) {
          const a=i/bry, x=bx+f*(kx+(k<3?-1:1)*(a-.8)**2*2), y=by-bry+i;
          b.setOn(x,y,C.dark);
          if(i<3&&k!==4)b.setOn(x+f,y,C.dark);
          if(b.fine) {
            const u=x+f*(i<3?.92:.02),v=y+.19;
            const dx=f*(k<3?-1:1)*(a-.8)*.57;
            h.stitch(b.fine,u,v,u+dx,v+1,C.dark,C.base);
            if(i>=3)h.stitch(b.fine,u-f*.19,v,u+dx-f*.19,v+1,h.tint(C.dark,.25,1),C.base);
          }
        }
      }
    },
    coat(b,C,g,h) {
      const {hx,hy,hry,hrx,f}=g, d=C.dark;
      for(const s of [-1,1]) {
        for(let k=0;k<4;k++) {
          b.setOn(hx+s*(1+k*.8),hy-hry+3-k*.55,d);
          b.setOn(hx+s*(hrx-1.6-k*.75),hy-1.8-k*.42,d);
          b.setOn(hx+s*(hrx-1-k*.62),hy+1.9+k*.56,d);
        }
        b.setOn(hx+f*.7+s*1.62,hy+3.5,C.muzzle);
      }
      h.ell(b,hx+f*.8,hy+3.4,3.9,2.4,C.muzzle,true);
      b.setOn(hx+f*.8,hy+2.4,h.tint(C.muzzle,.32,1));
      for(const s of [-1,1]) b.setOn(hx+f*.8+s*1.6,hy+3.1,C.nose);
    },
    mouth(b, p, g, h, mx, my) { b.set(mx - 1, my + 1, h.K); b.set(mx, my + 1, h.K); b.set(mx + 1, my + 1, h.K); return true; },
  };
  const hoofy = (extra) => Object.assign({
    ears(b, C, g, h) { sideEars(b, C, g, h, 3.2); },
    tail(b, C, g, h) { const side = -g.f; h.ell(b, g.bx + side * (g.brx - 0.3), g.by - 2.6 + Math.sin(g.t * 4) * 0.3, 1.4, 1.8, C.light); },
  }, extra);
  X.antelope = hoofy({
    behindHead(b,C,g,h) {hornSet(b,C,g,h,ridge,2.33,g.hry-2.084);},
    body(b,C,g,h) {
      const {bx,by,brx,f}=g;
      bellyLight(b,C,g,h,.72);
      for(let i=1;i<2*brx-1;i++) {
        const x=bx+f*(i-brx), a=(i-brx)/brx;
        b.setOn(x,by+.8-a*a*2.9,C.dark);
        if(i<5) b.setOn(x,by-.1-a*a*2.9,C.dark);
      }
    },
    coat(b,C,g,h) {
      const {hx,hy,f}=g;
      h.ell(b,hx+f*.8,hy+2.3,2.2,3.4,C.light,true);
      for(const s of [-1,1]) {
        for(let k=0;k<4;k++) b.setOn(hx+f*.8+s*(1.7+k*.7),hy+2.8-k,C.dark);
        h.ell(b,hx+s*3.9,hy-2.4,1.5,.65,C.light,true);
      }
    },
  });
  X.deer = hoofy({
    behindHead(b,C,g,h) {
      if(!C.antler) return;
      // 角杈分三支、同耳朵错开，侧面也能辨出公鹿。
      for(const s of [-1,1]) {
        const x=g.hx+s*2.6, y=g.hy-g.hry+1;
        for(let k=0;k<7;k++) h.rect(b,x+s*(k<3?k*.3:k*.8-1.2),y-k,1,2,C.antler);
        h.rect(b,x,y-5,1,3,C.antler);
        h.rect(b,x+s*3,y-6,1,2,C.antler);
      }
    },
    body(b,C,g,h) {
      const {bx,by,brx,bry,f}=g;
      h.ell(b,bx+f,by+bry*.55,brx*.72,bry*.53,C.light,true);
      if(C.spots) {
        for(let i=0;i<5;i++) {
          const x=bx+f*(i-2)*2.58, y=by-bry+1.65+(i-2)**2*.31;
          h.ell(b,x,y,.8,.7,C.light,true);
          if(i<4) b.setOn(x+f*1.25,y+1.74,'#ffffff');
          if(b.fine&&i<4){
            h.ell(b.fine,2*(x+f*1.25),2*(y+2.01),1.67,i%2?.98:1.26,C.light,true);
            h.stitch(b.fine,x+.16,y-.7,x-.42,y-.44,'#fff9e6');
          }
        }
      }
    },
    coat(b,C,g,h) {
      muzzle(b,C,g,h,2.9,2.1,3.4);
      for(const s of [-1,1]) {
        h.ell(b,g.hx+s*4.2,g.hy+1.9,1.45,1,C.light,true);
        b.setOn(g.hx+s*2.2,g.hy-3.2,C.light);
      }
    },
  });
  X.cow = hoofy({
    geo(g) { g.hrx += 0.4; g.brx += 0.8; },
    ears(b, C, g, h) { sideEars(b, C, g, h, 3.4, 0.4); },
    behindHead(b,C,g,h) {hornSet(b,C,g,h,calf,g.hrx-3.86,4.03);},
    tail(b, C, g, h) { thinTail(b, C, g, h, C.dark); },
    coat(b, C, g, h) {
      const { hx, hy, bx, by, brx, bry } = g;
      if (C.patch) { h.ell(b, hx - 4.6, hy - 2.6, 2.8, 2.4, C.patch, true); h.ell(b, hx + 5.4, hy - 0.2, 1.8, 2, C.patch, true); h.ell(b, bx - brx + 2.4, by - 1, 2.6, 2.4, C.patch, true); h.ell(b, bx + brx - 2, by + 1.4, 2.2, 2, C.patch, true); h.ell(b, bx + 1, by - bry + 1.4, 1.6, 1.2, C.patch, true); }
      else bellyLight(b, C, g, h);
    },
    mouth(b, p, g, h, mx, my) {
      const C=p.pal;
      h.ell(b,mx+.5,my+.8,4.5,2.64,C.muzzle,true);
      h.rect(b,mx-1,my,2,1,h.tint(C.muzzle,.55,1),true);
      b.set(mx - 2, my, '#a8606a'); b.set(mx + 2, my, '#a8606a');
      if (p.mouth === 'chew' && Math.floor((p.t || 0) * 8) % 2) h.rect(b, mx - 1, my + 2, 3, 1, h.K); else { b.set(mx - 1, my + 2, h.K); b.set(mx + 1, my + 2, h.K); }
      return true;
    },
  });
  X.yak = hoofy({
    geo(g,p) {
      g.brx+=1.4;g.bry+=.6;g.hrx+=.4;
      if(p.specialStroke!=null){
        const u=p.specialStroke;
        // 蹄子留在原位，头先偏向一边，甩到另一侧时短暂眯眼。
        const wave=g.shiver=lag=>{
          const v=Math.min(1,Math.max(0,(u-lag)*1.27));
          return Math.sin(Math.PI*v)*Math.sin(13.91*v);
        };
        g.hx+=1.9*g.f*wave(0);
        g.hy+=.73*Math.sin(3.8*Math.PI*u)*Math.sin(u*Math.PI);
        g.listen=wave(.06);
      }
    },
    ears(b, C, g, h) { sideEars(b, C, g, h, 2.4, -0.6); },
    behindHead(b,C,g,h) {hornSet(b,C,g,h,ox,g.hrx-2.88,3.71);},
    body(b,C,g,h) {
      const {bx,by,brx,bry,f}=g;
      h.ell(b,bx+f*2.3,by-bry*.52,5,4.5,C.base);
      const lift=Math.round(by+bry), curl=Math.sin(g.t*2)*.4+g.roll*.56;
      // 挂毛由肩胛分层往下落，转向时毛尖滞后，蹄子露出一至两行。
      for(let i=-4;i<=4;i++) {
        const x=bx+i*brx*.225, y=lift+1-Math.abs(i%3)*.44;
        const bottom=Math.min(y+1.5, g.lie?29.5:26.5);
        const top=by-2+Math.abs(i%3)*1.3;
        const lag=g.shiver?g.shiver(.156-i*f*.014)*f:0;
        const tip=x+Math.round(curl+f*.3+1.96*lag);
        if((g.flop!=null||g.shiver)&&Math.abs(i)===4)h.ell(b,x+1.12,top+.21,.89,.93,C.base);
        h.poly(b,[[x-1.8,top],[x+1.6,top-.7],[tip+1,bottom-1],[tip,bottom],[tip-1,bottom-1]],C.base);
        b.setOn(x-1,top+1,C.light);
        h.rect(b,x,top+2,1,2,h.tint(C.base,.12,1),true);
        h.rect(b,x+1,top,1,3,C.dark,true);
        h.rect(b,tip+1,bottom-3,1,2,C.dark,true);
        h.rect(b,tip,bottom-2,1,2,C.dark,true);
        if(b.fine){
          const s=.56*Math.sin(i+g.t*1.22),dy=top+1.2+(i%2)*.73;
          h.stitch(b.fine,x-.65,dy,tip-.76+s,bottom-1.4,h.tint(C.base,.21,1),C.base);
          h.stitch(b.fine,x+.46,dy+.6,tip+.12+s,bottom-.49,C.light,C.base);
          h.stitch(b.fine,x-.68,dy-.21,x-1.1,dy+.84,h.tint(C.light,.18,1),C.base);
        }
      }
    },
    head(b,C,g,h) {
      for(const s of [-1,1]) {
        const x=g.hx+s*3.2;
        h.ell(b,x,g.hy-g.hry+1.6,2.6,2.7,C.base);
        b.setOn(x,g.hy-g.hry,C.light);
      }
      for(let k=-3;k<=3;k++) {
        const x=g.hx+k+(g.shiver?1.15*g.f*g.shiver(.073):0), y=g.hy-g.hry;
        h.rect(b,x,y-.5,1,3+(k&1),k&1?C.base:C.dark);
        b.setOn(x,y+(k&1),C.light);
        if(b.fine&&k%2){
          h.stitch(b.fine,x+.24,y+1.74,x-g.f*.68,y+3.49,h.tint(C.light,.19,1),C.base);
          h.stitch(b.fine,x-.3,y-1,x-.69,y+.3,h.tint(C.base,.27,1),C.base);
        }
      }
    },
    coat(b,C,g,h) {
      muzzle(b,C,g,h,3.6,2.2,3.6,C.light);
      for(const s of [-1,1])b.setOn(g.hx+g.f*.8+s*1.55,g.hy+3.4,C.nose);
    },
    tail(b, C, g, h) { thinTail(b, C, g, h, C.dark); },
  });
  // 大卷的明面留白，阴面只画半弧，同色的毛也能看出厚度。
  // 用卷毛的背光弧线区分羊毛和羊驼额前较长的绒簇，卷心围出一道亮边。
  function curlTuft(f,h,x,y,wool,d) {
    const u=Math.floor(x*2),v=Math.floor(y*2);
    const hi=h.tint(wool,.65,1),lo=h.tint(wool,.22,0),mid=h.tint(wool,.12,0);
    for(const [i,j,c] of [[-3,-1,hi],[-2,-2,hi],[-1,-2,hi],[0,-2,hi],[1,-1,mid],[1,0,mid],[0,0,mid],
      [-2,2,mid],[-1,3,lo],[0,3,lo],[1,3,lo],[2,2,lo],[3,1,mid]])f.setOn(u+d*i,v+j,c);
  }
  function fleece(b,C,g,h,sheep) {
    const {bx,by,brx,bry}=g, wool=C.wool||C.base, shade=C.woolShade||C.dark;
    const w=brx+(sheep?.6:-.25), ht=bry+(sheep?.4:-.6);
    h.ell(b,bx,by-.4,w,ht,wool);
    for(let k=0;k<10;k++) {
      const a=k*Math.PI*.2;
      h.ell(b,bx+Math.cos(a)*w,Math.min(27.1,by-.6+Math.sin(a)*ht),2.05,1.85,wool);
    }
    for(let k=0;k<7;k++) {
      const x=bx+((k%4)-1.5+(k>3?.45:0))*w*.51;
      const y=by+(k<4?-ht*.64:.15)+(k%2);
      h.ell(b,x,y,2.1,1.75,shade,true);
      h.ell(b,x-.52,y-.68,1.9,1.65,wool,true);
      b.setOn(x-.65,y-1.5,h.tint(wool,.48,1));
      if(b.fine)curlTuft(b.fine,h,x,y-.24,wool,k%3?1:-1);
    }
  }
  function topknot(b,C,g,h) {
    const wool=C.wool||C.light, shade=C.woolShade||C.dark;
    for(const s of [-1,1,0]) {
      const x=g.hx+s*3, y=g.hy-g.hry+(s?-.1:-1.15);
      h.ell(b,x,y+.6,2.46,2.3,shade);
      h.ell(b,x-.2,y,2.48,2.14,wool);
      b.setOn(x-1,y-1,'#ffffff');
      if(b.fine)curlTuft(b.fine,h,x,y-.44,wool,s||1);
    }
  }
  X.alpaca = {
    geo(g) { if(!g.lie)g.hy-=g.stand?2.35:2.6; g.hrx-=1.4; g.hry-=.2; },
    ears(b,C,g,h) {
      for (const s of [-1,1]) {
        const back=g.ear==='back'||g.ear==='down'||g.listen===s?1.4:0;
        const x=g.hx+s*(3.9+back), y=g.hy-7.9+back;
        h.ell(b,x,y,1.44,3.5,C.base);h.ell(b,x,y+.1,.75,2.22,C.inner);
      }
    },
    body(b,C,g,h) {
      fleece(b,C,g,h,false);
      if(!g.lie&&g.hy<17) {
        const x=g.hx-.8*g.f;
        h.ell(b,x,g.hy+6.5,3.6,5,C.base);
        h.ell(b,x+g.f,g.hy+6.35,2.3,4.1,C.light,true);
        b.setOn(x-2*g.f,g.hy+7.3,C.dark);
      }
    },
    head:topknot,
    tail(b,C,g,h) { h.ell(b,g.bx-g.f*(g.brx+.2),g.by-2,1.6,2,C.base); },
    coat(b,C,g,h) { muzzle(b,C,g,h,2.7,1.8,3,C.light); },
  };
  X.sheep = {
    geo(g) { g.hrx-=1.6;g.hry-=.4;g.brx+=1.4;g.bry+=.4;if(g.lie)g.by-=1; },
    ears(b,C,g,h) { sideEars(b,C,g,h,2.6,-1.1); },
    body(b,C,g,h) { fleece(b,C,g,h,true); },
    head:topknot,
    tail(b,C,g,h) { h.ell(b,g.bx-g.f*(g.brx+1.6),g.by-1,1.6,1.66,C.wool); },
    coat(b,C,g,h) { muzzle(b,C,g,h,2.75,1.7,3,C.light); },
  };
  X.hippo = {
    geo(g,p) {
      g.hrx+=1.4;g.hry+=.6;g.hy+=.8;g.brx+=1.2;g.bry+=.4;
      if(p.specialStroke!=null){
        const u=p.specialStroke,k=Math.min(1,Math.max(0,(u-.1)/.35),Math.max(0,(.87-u)/.28));
        const open=g.gape=k*k*(3-2*k);
        const draw=.57*Math.sin(u*Math.PI);
        g.hx-=g.f*(.86*open+.3*draw);g.hy-=2.52*open+draw;
        g.hry+=1.17*open;
      }
    },
    ears(b,C,g,h) {
      if(g.gape!=null)for(const side of [-1,1])h.ell(b,g.hx+side*5.13,g.hy-5.57,1.04,1.31,C.base);
      roundEars(b,C,g,h,1.3,5.6,6.8);
    },
    coat(b, C, g, h) { bellyLight(b, C, g, h); },
    mouth(b, p, g, h, mx, my) {
      const C=p.pal;
      h.ell(b,mx+.5,my+1.3,5.7,3.3,C.muzzle,true);
      for(let s of [-1,1]) {
        const x=mx+s*2.8;
        h.rect(b,x-1,my,2,1,C.nose,true);b.setOn(x-1,my+1,C.dark);
        b.setOn(x+s,my-1,h.tint(C.muzzle,.4,1));
        b.setOn(x+s*1.7,my+1,C.light);
      }
      if(g.gape>.03){
        const k=g.gape,ry=1+2.19*k,cy=my+1.37+ry;
        const lip=h.tint(C.muzzle,.25,0),x=mx+.42;
        h.ell(b,x,cy,4.12+k*.69,ry+.76,lip,true);
        h.ell(b,x,cy,3.69+k*.55,ry,'#6e3544',true);
        if(k>.28){
          h.ell(b,x,cy+ry*.52,2.09+k*.81,.41+.76*k,'#da8c93',true);
          if(b.fine)h.stitch(b.fine,x-.96,cy+ry*.45,x+.15,cy+ry*.41,'#f1b19c');
        }
        // 圆短的牙尖分别跟上下唇移动，避开鼻孔和下眼线。
        for(const d of [-1,1]){
          h.ell(b,x+2.57*d,my+1.63,.81,.83*k+.38,'#fff2d5',true);
          if(k>.46)h.ell(b,x+2.68*d,cy+ry*.34,.69,.79*k+.18,'#ffdfbd',true);
        }
      }else if(g.gape==null&&(p.mouth==='open'||p.mouth==='yawn')){
        h.rect(b,mx-3,my+2,8,2,'#6e2434');b.set(mx-2,my+2,'#ffffff');b.set(mx+3,my+2,'#ffffff');
      }
      else { h.rect(b,mx-2,my+2,5,1,h.K); for(const s of [-1,1]) b.setOn(mx+s*3,my+2,C.light); }
      return true;
    },
    tail(b, C, g, h) { const side = -g.f; h.rect(b, Math.round(g.bx + side * (g.brx - 0.3)), Math.round(g.by - 1), 1, 3, C.base); },
  };
  function camelEase(t){
    const s=Math.max(0,Math.min(1,t));
    return s*s*(3-2*s);
  }
  // 同侧先后迈出，脚垫受力时在地面保持原位。慢下来时，先把空中的腿放下再回收支撑腿。
  function camelStride(p,g){
    const w=p.deskTravel;
    if(PP.G?.isle||p.portrait||p.steady||g.keys||g.swing!=null||(!g.walk&&(!g.rest||g.lie)))return null;
    // 停稳的前后两帧使用同一组腿形，不能在步幅归零时跳回旧的直杆脚。
    if(!g.walk&&!w)return {run:false,u:0,move:0,depth:0,a:0,stop:true,span:0,sway:0,bob:0,pitch:0,lean:0,nod:0};
    const run=g.walk?g.anim==='run':w.run, u=g.walk?g.cycle:w.cycle;
    const move=w?.move??1, flow=camelEase(move), a=2*Math.PI*(u+.141);
    const depth=flow*(run?1:.58), roll=Math.sin(2*a+.36);
    return {run,u,move,flow,depth,a,stop:!g.walk,span:PP.SPR.strideSpan('camel',run),
      sway:depth*(.21+.39*Math.sin(a)),bob:depth*(-.53-.82*Math.cos(2*a-.2)),
      pitch:depth*(.72*roll+.22*Math.sin(a)),lean:depth*(1.97+.55*Math.cos(2*a-.62)),
      nod:depth*((run?2.42:1.42)+.71*Math.sin(2*a-.66)+.31*Math.cos(a))};
  }
  function camelFoot(q,side,near){
    const stance=q.run?.51:.612, a=(1+q.u+.141+(near?0:.5)+(side>0?-.038:.016))%1;
    const swing=Math.max(0,(a-stance)/(1-stance));
    const dx=q.span*(stance*.5-a+camelEase(swing));
    const fly=Math.sin(swing*Math.PI)**2;
    const back=q.stop?camelEase((1-q.move-(swing>0?0:.315))/.68):0;
    const reach=q.stop?1-back:camelEase(q.move/.57);
    // 侧视奔走时前足落在肩前，后足在臀下靠后。避免靠大幅交叉去补足步距。
    const base=side*4.8+(near?-1.4:1.35), spread=(q.run?1:.58)*(side*1.58+(near?1.17:-1.12));
    const up=fly*reach*(q.run?3.58:2.36)+Math.sin(Math.PI*back)*Math.min(1.25,Math.abs(dx+spread)*.38);
    return {dx:(dx+spread)*reach,up,fold:fly*reach,base};
  }
  function camelStep(b,C,h,q,f,cx,cy,side,near){
    const k=camelFoot(q,side,near);
    const x0=cx+f*(k.base+q.depth*(side*.33+(near?.37:-.37))),y0=cy+1+side*q.pitch;
    const x1=16+f*(k.base-2+k.dx),y1=(near?29.45:28.45)-k.up;
    const high=near?C.base:C.dark, n=Math.ceil(Math.hypot(x1-x0,y1-y0)/.72);
    // 前腕向前，后跗向后，始终沿膝线圆转。末端留出脚垫受力时向两边铺开的宽度。
    for(let i=0;i<=n;i++){
      const u=i/n, bend=Math.sin(Math.PI*u)*(.86+1.22*k.fold+.17*q.depth);
      const x=x0+u*(x1-x0)+f*side*bend, y=y0+u*(y1-.71-y0);
      h.ell(b,x,y,1.04+.31*(1-u)+.17*k.fold,1.12,high);
      if(near&&i===Math.round(n*.44))b.setOn(x-.56,y,C.light);
    }
    const plant=Math.max(0,1-k.up);
    h.ell(b,x1+.51*f,y1,1.24+.47*plant,.744,C.dark);
    if(near&&plant>.52)b.setOn(x1-.46+.65*f,y1-.4,high);
  }
  // 两段咀嚼之间收颈，先停一下再咽下。下颌横移时上唇稍后跟上。
  function camelChew(p){
    if(p.specialStroke==null||p.mouth!=='chew'||p.steady||PP.G?.isle)return null;
    const s=p.specialStroke*2.97,w=camelEase(s/.27)*camelEase((2.97-s)/.44);
    const draw=camelEase((s-1.12)/.42)*camelEase((2.22-s)/.61);
    const a=2*Math.PI*(s<1.51?2*camelEase(s/1.41):3*camelEase((s-1.51)/1.46));
    return {shut:draw,weight:w,open:w*(.5-.5*Math.cos(a)),slide:w*Math.sin(a),ear:w*Math.sin(a*.5)};
  }
  // 骆驼：侧面站着——长腿、驼峰、往前伸的长脖子和长嘴巴，一眼就认得出来
  X.camel = {
    custom(b, p, g, h) {
      const C = p.pal, f = g.f, t = g.t, anim = g.anim, lie = anim === 'sleep' || anim === 'lie';
      const {walk,bite,wash,keys}=g,a=g.visit;
      // 先屈前腕，再降低肩线，翻身时将长颈收回驼峰旁，给帽饰留下垂直余量。
      const tuck=!PP.G?.isle&&anim==='crouch';
      const pace=camelStride(p,g),chew=camelChew(p);
      const rise=walk?(pace?0:Math.abs(g.roll)):g.inhale*.65+(a?.lift||0)*.59-(a?.low||0)*6.8;
      const held=g.swing!=null, swing=g.swing||0;
      const cx=16-f*2+swing*.55+f*(pace?.sway||0), cy=lie?24-rise*.42+.76*(g.flop||0):(tuck?22.2:18.6)-rise*.65-(anim==='jump'?2:0)+(held?1:0)+(pace?.bob||0);
      // 驼步同侧先后落地，前腕与后跗的弯折方向相反。近侧的肉垫较亮。
      const leg=(side,near)=>{
        if(pace)return camelStep(b,C,h,pace,f,cx,cy,side,near);
        const d=(g.step+(near?0:4)+(side>0?1:0))%8;
        const dy=walk?[0,0,0,0,1,2,2,1][d]:held?Math.round((side>0?1:-1)+(near?1:0)+side*f*swing*.56):0;
        const x0=cx+f*(side*4.8+(near?-1.4:1.35));
        const y0=Math.round(cy+1), y=(near?29:28)-dy, n=y-y0;
        const stride=walk?[2,1,0,-1,-2,-1,0,2][d]*(anim==='run'?1.4:1):0;
        const x1=x0+f*stride+(held?swing*.72-side*f*1.15:tuck?-side*f*1.23:0);
        for(let i=0;i<n;i++) {
          const a=i/n, x=x0+(x1-x0)*a+f*side*Math.sin(a*Math.PI)*(tuck?1.44:.9+dy*.28);
          h.rect(b,x-1,y0+i,2,1,near?C.base:C.dark);
          if(near&&i===4)b.set(x-1,y0+i,C.light);
        }
        h.rect(b,x1-1+f*.5,y,3,1,C.dark);
      };
      let previous;
      for(let i=0;i<7;i++) {
        const swing=Math.sin(t*2-i*.16)*i*.12+(pace?pace.depth*(.18+.15*Math.sin(pace.a-i*.23))*i:0);
        const x=Math.round(cx-f*(7.2+i*.35+swing));
        const y=cy-1+i-(pace?.pitch||0);
        if(i&&x!==previous)b.set(previous,y,C.dark);
        b.set(x,y,C.dark);previous=x;
      }
      if(!lie&&!keys){leg(-1,false);leg(1,false);}
      h.ell(b,cx,cy,8.4,(lie?3.8:4.6)+.42*g.inhale,C.base);
      if(pace)for(const s of [-1,1])h.ell(b,cx+f*s*4.72,cy+s*pace.pitch,3.56,4.34,C.base);
      h.ell(b,cx+f,cy+1.7,5.6,1.85,C.light,true);
      if(!lie&&!keys){leg(-1,true);leg(1,true);}
      else if(!g.flop)for(const d of [-1,1])h.ell(b,cx+d*4,cy+3,3,1.4,C.base);
      if(g.flop){g.bx=cx;g.by=cy;g.brx=8.4;g.bry=4.25;}
      // 驼峰（一个或两个）
      const humpX=cx+(pace?f*.57*pace.depth*Math.sin(2*pace.a-.89):0),humpY=cy-(pace?.pitch||0)*.36;
      if (C.humps === 2) { h.ell(b, humpX - f * 3.4, humpY - 4, 3.2, 3.4, C.base); h.ell(b, humpX + f * 2.2, humpY - 4, 3, 3.2, C.base); h.ell(b, humpX - f * 3.4, humpY - 6.2, 2, 1, C.light, true); h.ell(b, humpX + f * 2.2, humpY - 6.2, 1.8, 1, C.light, true); }
      else { h.ell(b, humpX - f * 0.6, humpY - 4.4, 4.4, 4, C.base); h.ell(b, humpX - f * 1.2, humpY - 6.8, 2.6, 1.2, C.light, true); }
      if(b.fine) {
        for(const k of C.humps===2?[-3.4,2.2]:[-.6]){
          const x=humpX+f*k,y=humpY-4.6;
          for(const [u,v]of [[-2,.14],[-1.4,.83],[1.2,-.22],[2.11,-.92]]){
            h.stitch(b.fine,x+f*u,y+v,x+f*(u+.79),y+v+.62,h.tint(C.base,.22,0),C.base);
            h.stitch(b.fine,x+f*u,y+v+.5,x+f*(u+.67),y+v+1.11,h.tint(C.base,.42,1),C.base);
          }
        }
      }
      // 脖子：从胸前弯上去，再往前伸
      const nx0=cx+f*6.1,ny0=cy-1.1+(pace?.pitch||0);
      // 放慢颈部的前探和回弹，耳朵最后才回正。鼻尖和眼睛共用头部中心。
      const visit=a?.94*a.low-.77*a.brace+(3.69-2.18*a.aim)*a.reach+.52*a.ripple:0;
      const dip=anim==='eat'?10+bite*2:lie?1.5:tuck?2.70:anim==='groom'?wash*.9:keys?g.press:g.fan*.77+visit;
      const hx=cx+f*(tuck?7.14:lie||held?8:anim==='eat'?9.2:10-wash*.88)+g.swayX*.68-swing*.55+
        (a?f*(.64*a.lift-.87*a.brace-1.48*a.low)-.81*f:g.rest||pace?-.81*f:0)+f*(g.flop||0)*1.69+
        f*((pace?.lean||0)+(chew?.56*chew.weight-2.42*chew.shut+.31*chew.slide:0));
      const hy=cy-10.6+dip-(walk?(pace?0:g.roll*.68):g.inhale*.6)-(held?1.35:0)+(g.flop||0)*4.86+
        (pace?.nod||0)+(chew?.76*chew.weight-.97*chew.shut+.49*chew.open:0);
      for(let k=0;k<=10;k++){
        const a=k*.1, x=nx0+(hx-f*1.4-nx0)*a+f*(1.5*Math.sin(a*Math.PI*1.4)+Math.sin(Math.PI*a)*((pace?.pitch||0)*.55+(chew?.shut||0)*1.11)), y=ny0+(hy+1.2-ny0)*a;
        h.ell(b,x,y,2.25-a*.62,2.1,C.base);
        b.setOn(x+f*1.35-.5,y,C.light);
        if(k<8)b.setOn(x-f*1.7-.5,y,C.dark);
      }
      h.ell(b,hx,hy,3.8,3.2,C.base);
      if(chew)h.ell(b,hx+f*(3.02+chew.slide*.59),hy+2.14+.97*chew.open,2.16,1.11,C.base);
      h.ell(b,hx+f*3.6,hy+1.2,2.6,2,C.light);
      const earX=hx-f*(2.7+(pace?.depth||0)*.47), earY=hy-3.4+g.listen*.58+(chew?.ear||0)*.48+(pace?.depth||0)*.53;
      h.ell(b,earX,earY,1.4,1.8,C.base);
      b.setOn(earX-.5,earY,C.inner);
      g.hx = hx; g.hy = hy;
      p.__geo = { kind: 'camel', hx, hy, f, lie, chew, hatX: hx, hatY: PP.G?.isle?hy-2:hy+1.19 };
    },
    face(b, p, g, h) {
      const C = p.pal, q = p.__geo, eyes = p.eyes || 'open', f = q.f;
      const ex = Math.round(q.hx + f * 0.6), ey = Math.round(q.hy - 0.6);
      h.drawEye(b, ex, ey, eyes, p.look || [0, 0], f > 0, C, C.base);
      // 长睫毛
      if (eyes === 'open') b.set(ex - f * 2, ey - 2, h.K);
      const mx = Math.round(q.hx + f * 5.2), my = Math.round(q.hy + 1.4);
      b.set(mx, my - 1, C.dark); // 鼻孔
      if(q.chew){
        const {slide,open}=q.chew;
        b.setOn(mx-f,my+1,h.K);
        if(open>.36)b.setOn(mx-2*f,my+1,h.K);
        if(b.fine)h.stitch(b.fine,q.hx+f*(2.36+slide*.65),q.hy+2.53+.89*open,q.hx+f*(4.29+slide*.48),q.hy+2.52+.69*open,h.K);
      }else if (p.mouth === 'chew' && Math.floor((p.t || 0) * 8) % 2) h.rect(b, mx - f * 2, my + 1, 2, 1, h.K); else b.set(mx - f, my + 1, h.K);
      return true;
    },
  };
  X.monkey = {
    geo(g) { if(g.rest&&!g.lie){g.pawSpread=3.4;g.pawY=24.4-g.inhale;} },
    ears(b,C,g,h) {
      for(const s of [-1,1])ear2(b,h,g.hx+s*(g.hrx+.56),g.hy-(s===g.listen?1:0),2.86,3.1,C.base,C.inner);
    },
    tail(b,C,g,h) {
      const d=-g.f;
      if(g.lie){h.ell(b,g.bx+d*5,g.by+3,6,1,C.base);return;}
      // 卷尾在耳后留一点空隙。尾根先动，尾梢晚四分之一拍。
      const sway=Math.sin(g.t*2.55);
      const x=g.bx+d*(g.brx-.6),y=g.by+3.3;
      for(let i=0;i<9;i++) {
        const a=i/8;
        h.ell(b,x+d*5.45*Math.sin(a*Math.PI*.6),y-i+sway*a,1.18,1.1,C.base);
      }
      for(let i=0;i<14;i++) {
        const a=i*.39,r=2.82-i*.119;
        const xp=x+d*(4.4+r*Math.cos(a)),yp=y-8.1-r*Math.sin(a)+sway;
        h.ell(b,xp,yp,1.03,1.1,i>9?C.dark:C.base);
      }
    },
    head(b,C,g,h) {
      const x=g.hx-g.f*1.2,y=g.hy-g.hry;
      taper(b,h,x,y,g.f,[[.13,-1,1.77],[-.48,.42,1.26],[-1.71,1.61,.72]],C.base);
      if(b.fine)h.stitch(b.fine,x-g.f*1.69,y-1.44,x+g.f*.8,y+1.37,h.tint(C.base,.32,1),C.base);
    },
    coat(b,C,g,h) {
      const {hx,hy,f}=g,fx=hx+f*.8;
      for(const d of [-1,1]){
        h.ell(b,fx+d*3,hy-.7,3.5,3.8,C.light,true);
        b.setOn(fx+d*3.6,hy-4,C.inner);
      }
      h.ell(b,fx,hy+2.6,4.5,2.7,C.light,true);
      bellyLight(b,C,g,h,1.2);
    },
  };
  X.meerkat = {
    geo(g) {
      if(!g.lie){g.hy-=1.4;g.by-=.8;g.bry+=1;}
      g.hrx-=1.6;g.hry-=.6;g.brx-=1.2;
      if(g.rest&&!g.lie){g.pawSpread=2.35;g.pawY=21.3-g.inhale;}
    },
    ears(b,C,g,h) {
      for(const s of [-1,1])ear2(b,h,g.hx+s*(g.hrx-.4),g.hy-2.8,1.66,1.9,C.dark,C.base);
    },
    tail(b,C,g,h) {
      const d=-g.f,x=g.bx+d*(g.brx-1),y=g.by+3;
      for(let k=0;k<8;k++) {
        const rise=g.lie?0:Math.max(0,k-3)*.72;
        h.ell(b,x+d*k,y-rise+.5*Math.sin(g.t*2.2+k*.31),1.24,k>5?1:1.6,k>5?C.dark:C.base);
      }
    },
    coat(b,C,g,h) {
      bellyLight(b,C,g,h,.82);
      const {hx,hy,f}=g,fx=hx+f*.8;
      for(const s of [-1,1]) {
        h.ell(b,fx+s*3.4,hy-.2,2.8,2.76,g.lie||g.wash?h.tint(C.dark,.31,1):C.dark,true);
        h.rect(b,fx+s*3.3-1,hy-3.45,3,1,C.light,true);
        b.setOn(fx+s*4.8,hy+1.5,C.dark);
      }
      muzzle(b,C,g,h,2.75,2.16,3);
    },
  };

  // ---------- 完全自己画的 ----------
  // 海豹：一个圆滚滚的灰色团子，前鳍拍拍，后鳍在后面
  X.seal = {
    custom(b, p, g, h) {
      const C = p.pal, f = g.f, t = g.t, anim = g.anim, lie = anim === 'sleep' || anim === 'lie';
      let [cy, ry, rx] = h.blobFit(g, p, lie ? 23.6 : 21.4, lie ? 5.6 : 7.2, lie ? 11 : 9.4);
      if (g.keys) cy -= 1.2;
      const a=g.visit;
      if(a){
        const up=1.126*a.lift+.54*a.settle-1.35*a.low-.79*a.brace;
        ry+=up;cy-=up;rx-=.48*up;
      }
      const flap=g.walk?g.roll:(g.swing||0)*.56;
      const cx=16+(g.jsk||0)*.5+g.swayX+flap*.7;
      const reach=g.bite*.55-g.wash*.4;
      cy+=reach*.5;ry-=reach*.4;
      if(g.flop){ry+=1.89*g.flop;cy=29.16-ry;rx-=g.flop;}
      const tx=cx-f*(rx+.4)+flap*.61, ty=cy+ry-1.6+flap*.6*f;
      if(g.flop){
        // 后鳍同向弯上来，前鳍晚半拍贴向腹部。留出脸部正中的净空。
        const u=g.flop,s=Math.sin(t*9),x=tx+2.31*u*f,y=ty-(8.23+.67*s)*u;
        h.ell(b,x,ty-3.8*u,2.12,1.57+3.92*u,C.dark);
        h.ell(b,x,y,3.2,1.5,C.dark);
        h.ell(b,x+f*1.55,y-.89*u,1.73,1.97,C.base);
        for(const d of [-1,1]){
          const px=cx+d*(rx-1),py=cy+2.1-u*(7.5+d*s);
          h.ell(b,px,cy+1.8-u*3.2,2.13,1.91+u*3.28,C.base);
          h.ell(b,px,py,1.78,1.24+u*1.51,C.dark);
          h.ell(b,px,py+.65,1.31,1.52,C.base,true);
        }
      }else h.ell(b,tx,ty,3.2,1.5,C.dark);
      if(!lie) {
        const y=ty-1.4-.63*Math.sin(t*2.2)-Math.abs(flap);
        h.ell(b,tx-f*.9,y,1.8,2.1,C.dark);
        b.setOn(tx-f*1.4,y-.9,C.base);
      }
      if(!g.keys&&anim!=='clap'&&!lie)for(const d of [-1,1]) {
        const beat=flap*1.8+g.fan*.9;
        const wave=a&&(a.wake||d===f)?a.lift:0;
        const ex=cx+d*(rx+1.5+wave*2.24),ey=Math.min(28.5,cy+4.7-d*beat-
          (wave?wave*(5.08+1.93*a.aim)+1.24*a.ripple:0));
        if(wave>.14){
          h.ell(b,ex-d*.46,ey,1.61,1.9,C.dark);
          h.ell(b,ex-d*.72,ey-.37,1.14,1.47,C.base);
        }
        h.poly(b,[[cx+d*5,cy],[ex,ey-1],[ex-d,ey+1],[cx+d*6,cy+5.5]],C.dark);
        h.ell(b,ex-d*.85,ey-.5,1.35,1.1,C.base,true);
      }
      h.ell(b, cx, cy, rx, ry, C.base);
      if(b.fine)for(const d of [-1,1]){
        const u=cx+d*(rx-2.3);
        h.ell(b.fine,u*2,cy*2-3.56,1.86,1.33,h.tint(C.base,.18,0),true);
        h.ell(b.fine,u*2+1.63*d,cy*2-6.61,1.03,1.01,h.tint(C.base,.14,0),true);
        h.stitch(b.fine,u-.4*d,cy+.49,u+.57*d,cy+.46,h.tint(C.base,.42,1),C.base);
      }
      g.hx=cx+f*(.6+g.bite*.45);g.hy=cy-ry*.4+reach;
      g.hrx=rx-1;g.hry=4;
      p.__geo = { kind: 'seal', cx, cy, rx, ry, hatX: cx, hatY: cy - ry + 5.5 };
    },
    face(b, p, g, h) {
      const C = p.pal, q = p.__geo, lx = h.lookX(p), eyes = p.eyes || 'open', look = p.look || [0, 0];
      h.ell(b, q.cx, q.cy + 2.4, q.rx - 3, q.ry - 2.6, C.light, true);
      for (const [x, y] of [[-3, -2], [3.4, -3], [-5, 1.4], [5, 2]]) b.setOn(q.cx + x, q.cy + y, C.dark);
      if(!g.lie&&!g.keys&&(g.wash||g.bite||g.fan)) {
        const x=q.cx-g.f*(7-g.wash),y=q.cy+4-g.wash*1.62;
        h.ell(b,x,y,2.5,2.18,C.dark,true);
        h.ell(b,x-.46,y-.47,2.1,1.8,C.base,true);
        b.setOn(x-g.f,y-1,C.light);
      }
      if(g.anim==='clap') {
        const k=p.pawStep||0;
        for(const d of [-1,1]) {
          const x=q.cx+d*(5.5-1.9*k), y=q.cy+4-.4*k;
          h.ell(b,x,y,2.4,2.6,C.dark);
          h.ell(b,x+.2,y-.6,1.5,1.7,C.base,true);
          b.setOn(x-d,y-1,C.light);
          if(k===2) h.rect(b,x+d*3,y+1,1,2,C.light,true);
        }
      }
      const ey = Math.round(g.hy), mx = Math.round(g.hx) + lx;
      h.drawEye(b, mx - 3, ey, eyes, look, true, C, C.base); h.drawEye(b, mx + 3, ey, eyes, look, false, C, C.base);
      b.set(mx, ey + 2, C.nose); b.set(mx - 1, ey + 2, C.nose); b.set(mx, ey + 3, h.K);
      for (const s of [-1, 1]) {
        h.ell(b,mx+s*2,ey+3.6,1.6,1.15,'#fff9eb',true);
        for(let i=0;i<3;i++)b.setOn(mx+s*(3+i),ey+3+(i===2?1:0),C.dark);
        b.setOn(mx+s*5,ey+1,C.light);b.setOn(mx+s*6,ey,C.light);
      }
      return true;
    },
  };
  // 呼吸、落脚和演出各有自己的钟。起跳的 .62 是双足落地，之后留一小段给手腕、外羽依次折回。
  const unfurl=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  function listening(p,g,free){
    const stretch=free&&p.stretchAt!=null&&g.anim==='stretch'?p.stretchAt:0;
    const t=free&&!p.petting&&!stretch&&p.greeting?p.greeting.t:0;
    return {
      peek:unfurl((t-.05)/.23)-unfurl((t-.62)/.34),
      nod:unfurl((t-.25)/.17)-unfurl((t-.46)/.29),
      bow:unfurl(stretch/.19)-unfurl((stretch-.22)/.25),
      reach:unfurl((stretch-.17)/.28)-unfurl((stretch-.58)/.38)
    };
  }
  // 伸开时先提肩再送腕和翼尖。信天翁的初级飞羽很长，收好时沿背叠在尾上。
  // 海鸥的肘弯明显，鹦鹉的覆羽较宽。无论展开还是落下，都沿同一片翼面着色。
  function fanWing(b,h,C,d,f,cx,cy,rx,wing,tip,glider,macaw,spread,phase,brake,tilt) {
    const X=u=>cx+u*d, rear=d===-f;
    const fold=rear?(glider?14.8:macaw?9.9:9.2):rx-.25;
    const stroke=Math.sin(phase),wristBeat=Math.sin(phase+.93);
    const sweep=glider?0:Math.max(0,-wristBeat)*1.16;
    const full=Math.min(17.78-d*(cx-16),(glider?17.53:macaw?13.71:14.84)-sweep);
    const k=spread,seat=1-k;
    const length=fold*seat+full*k;
    const low=cy+tilt*(rear?-1:1);
    const tipY=low+seat*((glider&&rear?4.48:2.21)-2.2*brake)+k*((glider?1.42:macaw?5.03:4.77)*stroke-(glider?3:3.8)-brake);
    const wristX=rx*.75+(length-rx*.75)*(glider?.45:macaw?.49:.56);
    const wristY=low-seat*(glider?.13:.74)+k*((glider?.75:2.87)*wristBeat-(glider?3.31:macaw?3.96:4.63)-.52*brake);
    const thick=(glider?3.55:macaw?5.43:4.32);
    const root=rx-3.33, wrist=wristX-.45, toe=length-wrist, edge=tipY-wristY;
    const pos=(u,v)=>[X(wrist+toe*u),wristY+edge*u+v];
    // 最后一节要保留实宽。斜向只有一格的长尖会在小稿的两行间断开。
    const lip=1-Math.min(1.27/toe,.45), bend=Math.min(.66,lip-.15);
    h.poly(b,[[X(root),cy-1.84], [X(wrist-.44),wristY+.44],pos(.26,0),
      [X(wrist+toe*lip),tipY+.18],[X(length),tipY+.39],[X(length),tipY+2.16],
      [X(wrist+toe*lip),tipY+2.48],pos(bend,3.36+.62*k),pos(.34,3.73+.77*k),
      [X(wrist-.41),wristY+thick+1.29*seat],[X(root-.36),cy+4.88]],wing);
    const band=macaw?C.light:C.base;
    h.poly(b,[[X(root-.22),cy-1.34],[X(wrist),wristY+.29],pos(.54,.35),pos(.38,1.75),
      pos(.19,1.44),pos(.03,2.28),[X(root-.2),cy+.63]],band,true);
    if(!glider&&!macaw)h.poly(b,[pos(.56,.27),pos(1.24,0),pos(1,4.04),pos(.72,4.07),pos(.55,1.45)],tip,true);
    if(b.fine){
      const light=h.tint(wing,.34,1),dark=h.tint(wing,.23,0);
      for(let i=0;i<3;i++){
        const from=pos(.17-i*.067,1.28+i*.93),to=pos(.95-i*.16,.94+i*1.47);
        h.stitch(b.fine,...from,...to,light,wing);
        h.stitch(b.fine,from[0],from[1]+.6,to[0],to[1]+.54,dark,wing);
      }
      h.stitch(b.fine,...pos(.57,.41),...pos(.97,.31),h.tint(tip,.46,1),tip);
    }
  }
  // 海鸥弯翼，信天翁长翼滑翔，鹦鹉收起蓝色长尾羽。翅尖比肩关节晚半拍。
  function bird(kind) {
    const glider=kind==='albatross', macaw=kind==='parrot';
    return {
      custom(b,p,g,h) {
        const C=p.pal, {f,t,anim,lie,keys}=g;
        let [cy,ry,rx]=h.blobFit(g,p,lie?23:glider?19.2:20.4,lie?6:glider?8.6:7.6,lie?9:glider?8:7.2);
        const free=!keys&&!lie, tHop=free&&p.hopCycle!=null&&!p.portrait&&!p.transform?p.hopCycle:null;
        const demo=free&&p.flying&&p.wingTime!=null;
        const fly=free&&(anim==='jump'||anim==='fall'||anim==='dance'||p.struggle||p.flying);
        const q=listening(p,g,free&&g.swing==null&&!fly&&tHop==null);
        const u=tHop??(demo?p.wingTime:0);
        const pop=tHop!=null?unfurl(u/.23)-unfurl((u-.43)/.325):
          demo?unfurl(u/.245)-unfurl((u-.68)/.31):fly?1:0;
        const tuck=tHop!=null?unfurl(u/.168)-unfurl((u-.346)/.258):demo?0:fly?1:0;
        const brake=tHop!=null?unfurl((u-.28)/.22)-unfurl((u-.57)/.19):0;
        const impact=tHop!=null?unfurl((u-.55)/.105)-unfurl((u-.66)/.145):0;
        const flex=(p.fromNap?.65:.46)*q.reach;
        const spread=pop+flex;
        const phase=tHop!=null?u*(glider?5.88:macaw?13.32:10.67)-1.76:
          demo?u*(glider?6.15:macaw?16.53:12.3)-1.46:t*(glider?4.8:macaw?12:9);
        const tilt=(g.swing||0)*.32+(g.wash||0)*.54+q.peek*.31-.37*q.nod+brake*.54;
        const cx=16+(g.jsk||0)*.5+g.swayX*.6+g.roll*.45+f*(q.peek*.38+((macaw?.52:.37)*tuck-.24*brake));
        const rise=tuck*(.73-.44*Math.sin(phase+.75))-.47*impact;
        if(keys)cy-=1.4;
        const low=.83*q.bow-.62*q.reach-.27*q.peek+q.nod*.36+(demo?Math.sin(phase)*pop*.31:0);
        cy+=low-rise;
        ry-=low;
        if (anim==='eat') {const dip=.25+g.bite*.78;cy+=dip;ry-=dip;}
        const wing=C.wing||C.dark, tip=C.tail||wing;
        // 落足前尾羽压低刹住；脚趾先从腹下探出，碰到地面才摊开。
        if(macaw)for(let j=0;j<2;j++) {
          const y=cy+ry*.48-j*1.73;
          const plume=cx-f*(11.23-j*1.49+1.08*tuck+.37*brake);
          const end=Math.min(g.swing==null?29.46:cy+ry+.9,y+5.35-2.7*tuck+.96*brake);
          h.poly(b,[[cx-f*2,y-2],[cx-f*6,y-1.69],[plume,end-1.48],
            [plume+f*.08,end-.36],[plume+f*1.39,end],[cx-f*3,y+1.17]],j?(C.tail2||C.light):tip);
        }
        else h.poly(b,[[cx-f*2,cy+.13],[cx-f*(glider?11.36:10),cy+3.16-1.65*tuck+.76*brake],[cx-f*(glider?11.15:9.82),cy+4.36-1.65*tuck+.76*brake],[cx-f*5,cy+5.73]],tip);
        if(free&&(g.swing==null||!fly)){
          for(const d of [-1,1]){
            const lift=d<0?g.pawL:g.pawR;
            const x=g.swing==null?15.5+d*(2.57+.48*brake-.73*tuck)+f*(brake*.91-tuck*1.09):cx-.5+d*2.6+g.swing*.34;
            const y=(g.swing==null?29-tuck*3.87:1+Math.min(cy+ry,28+(g.extra||0)))-lift;
            const knee=Math.round(Math.min(y-2,cy+ry-2.53));
            h.rect(b,x,knee,1,Math.round(y)-knee,C.paw);
            h.rect(b,x-1,y,3,1,C.paw);
            if(!macaw)b.set(x+f*2,y,C.nose);
          }
        }
        for(const d of [-1,1])if(spread>0||glider&&d===-f) {
          fanWing(b,h,C,d,f,cx,cy,rx,wing,tip,glider,macaw,spread,phase,brake,tilt);
        }
        h.ell(b,cx,cy,rx,ry,C.base);
        const feeding=anim==='eat',peck=feeding?.55+g.bite*.72:0;
        const hx=cx+f*((glider?1.3:.55)+peck-g.wash*.72+q.peek*.68+.62*q.bow);
        const hy=cy-(glider?3.6:1.9)+peck+g.wash*.42+.79*q.nod-.47*q.peek+.77*q.bow-.53*q.reach;
        if(q.peek||q.bow||q.reach)h.ell(b,hx,hy,6.45,5.63,C.base);
        if(glider)h.ell(b,hx,hy,6.8,6.6,C.base);
        else if(g.wash||feeding)h.ell(b,hx,hy,6,5.4,C.base);
        // 肩膀仍然盖在胸侧。外羽展开时收窄覆羽，让肩根和手腕始终相接。
        if (!keys) for (const d of [-1,1]) {
          const lift=g.swing!=null?1.35+d*g.swing*.75:anim==='knead'?d*g.fan*.6:d===-f?g.wash*.94:0;
          const x=cx+d*(rx-1.1+Math.max(0,lift)*.63+.44*spread);
          const y=cy+(glider?2.6:1.8)-lift-(glider?3.37:2.7)*spread-tilt*d*f;
          h.ell(b,x,y,(glider?2.6:2)-.46*spread,ry*(.58-.28*spread),wing);
          h.ell(b,x,y-2+spread,.95,1.8-.63*spread,macaw?C.light:C.base,true);
          for(let i=0;i<3;i++) {
            b.setOn(x-(i%2)*d,y+1+i,tip);
            b.setOn(x+d,y+i,macaw?C.light:wing);
          }
          if (glider) {
            for(let i=0;i<3;i++) b.setOn(x+d,y+i,i===0?'#aba7b2':'#737184');
          } else if (!macaw) b.setOn(x+d,y+1,'#d4ddea');
          if(b.fine)for(let j=0;j<3;j++) {
            const u=x+.72*d-j*.5*d,v=y-1.9+j*1.46;
            h.stitch(b.fine,u,v,u-d*1.17,v+1.65,h.tint(wing,.34,1),wing);
            h.stitch(b.fine,u+.46*d,v,u-d*.65,v+1.71,h.tint(wing,.2,0),wing);
          }
        }
        if (macaw) {
          const y=cy-ry+1-g.listen*.66-q.peek*.47+q.nod*.71, c=C.crest||C.base;
          h.poly(b,[[cx-f*3.1,y+1.27],[cx-f*4.21,y-2.56],[cx-f*3.10,y-2.81],
            [cx+f*.31,y-.46],[cx+f*1.35,y-1.67],[cx+f*2.38,y-1.72],[cx+f*3.37,y+1.47]],c);
          b.setOn(cx-f*2,y-1,C.light);
        }
        p.__geo={kind:'chick',bird:kind,cx,cy,rx,ry,hx,hy,lie,hatX:hx,hatY:hy-.2};
      },
    };
  }
  X.seagull = bird('seagull');
  X.parrot = bird('parrot');
  // 花园鳗：从沙洞里探出一截弯弯的身子，脸朝着水流，随水摇摆；睡觉 / 害羞时缩回洞里只露个头
  function burrow(fine,C,h,y){
    if(!fine)return;
    // 洞口内圈有阴影，近侧拢起半圈浅沙，缝里露出两三粒贝砂。
    h.ell(fine,32,y*2,12.2,3.83,C.sand);
    h.ell(fine,32,y*2-.6,8.46,2.32,C.sandDark);
    h.ell(fine,32,y*2+.6,6.55,1.34,h.tint(C.sandDark,.23,0));
    const grit=h.tint(C.sand,.55,1);
    for(const [x,d]of [[21,0],[22,-1],[24,1],[26,-2],[37,-3],[38,2],[39,2],[36,3],[31,3],[41,-1]])
      fine.setOn(x,2*y+d,grit);
  }
  function eelHead(fine,C,h,x,y,f,probe){
    if(!fine)return;
    const u=2*x,v=2*y,scute=h.tint(C.base,.14,0);
    h.ell(fine,u-.4*f,v,7.19,5.62,C.base);
    h.ell(fine,u+4.31*f,v+1.37,4.69,3.18,C.base);
    h.ell(fine,u-4.38*f,v+.75,1.78,1.73,C.dark,true);
    h.ell(fine,u-3.25*f,v-2.47,1.1,.93,h.tint(C.dark,.27,1),true);
    h.ell(fine,u+3.36*f,v+2.56,4.52,1.68,h.tint(C.base,.56,1),true);
    h.stitch(fine,x-1.73*f,y+1.73,x-.97*f,y+2.33,scute);
    h.stitch(fine,x-.74*f,y-2.16,x+1.23*f,y-2.2,C.light);
    if(probe)h.ell(fine,u+5.2*f,v+4.14,3.26,2.88,C.base);
  }
  // 提前弯颈再以吻尖轻触键面。只在角色上记最后一张看得见的姿势和节拍，不保存按键。
  function eelReach(p,g,pts,loose){
    const k=g.keys,s=p.eelPose,f=g.f;
    const limited=!!(s&&PP.G?.save?.settings?.reduceMotion);
    const at=k&&s&&!limited?s.beat:null;
    if(limited&&k)k.down=false;
    if(!k&&!s)return null;
    const tip=pts[pts.length-1],home={x:tip[0]+f*1.2,y:tip[1]-.4,face:f,curl:0};
    const active=!loose&&(k||g.rest&&!g.lie||g.rub)&&p.eelRoll==null;
    if(s&&(g.t-s.frame>.35||g.t<s.frame)){
      s.pose=null;s.at=null;s.from=null;s.until=0;
    }
    if(s)s.frame=g.t;
    if(s&&!active){
      s.pose=home;s.at=null;s.from=null;s.until=0;s.facing=f;s.visit=false;
      if(k)k.down=false;
      return null;
    }
    const turn=s&&!k&&s.pose&&(f!==s.facing||s.visit&&!g.visit&&Math.hypot(home.x-s.pose.x,home.y-s.pose.y)>1.1);
    if(s&&(at!==s.at||turn)){
      s.from=s.pose||home;
      // 减弱动效时只有跟随目光的转向，放慢这个既有动作，不为按键再添点头。
      s.span=limited?.348:.21;
      s.until=turn||at==null&&s.at!=null?g.t+s.span:0;
      s.at=at;
    }
    if(s){s.visit=!!g.visit;s.facing=f;}
    let pose,touch=false;
    const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
    const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,
      face:a.face+(b.face-a.face)*t,curl:a.curl+(b.curl-a.curl)*t});
    if(k&&!limited&&(at!=null||!s)){
      const age=Math.max(0,p.keyAge??0),side=k.side,start=s?.from||home;
      const dip={x:k.x-side*1.8,y:22.16,face:side,curl:1};
      const wait={x:k.x-side*1.61,y:18.61,face:side,curl:.66};
      const distance=Math.hypot(start.x-dip.x,start.y-dip.y);
      const reach=Math.max(68,Math.min(138,23+distance*9));
      if(!s)pose=k.down?dip:wait;
      else if(age<reach)pose=mix(start,dip,.52*ease(age/reach)+.48*age/reach);
      else if(age<reach+53)pose=dip;
      else if(age<reach+158)pose=mix(dip,wait,ease((age-reach-53)/105));
      else if(age<715)pose=mix(wait,home,ease((age-322)/393));
      touch=s?age>=reach-3&&age<reach+53:k.down;
      // F.onKey 仍在这一帧显示真键名，实体键只在吻端抵达后压下。
      k.down=touch;
    }else if(s?.until>g.t)pose=mix(s.from,home,ease(1-(s.until-g.t)/s.span));
    if(s)s.pose=pose||home;
    if(!pose)return null;
    // 同一条有斑点的身体从沙洞里向前弯，近头部才改变方向。窝口始终固定。
    const base=pts[0][1],dx=pose.x-pose.face*1.2-tip[0],dy=pose.y+.4-tip[1];
    for(let i=1;i<pts.length;i++){
      const u=i/(pts.length-1),pt=pts[i],bend=pose.curl*Math.sin(u*Math.PI);
      const restX=16+(tip[0]-16)*u*u,restY=base+(tip[1]-base)*u;
      pt[0]+=(restX-pt[0])*pose.curl+u*u*dx-3.94*pose.face*bend;
      pt[1]+=(restY-pt[1])*pose.curl+u*dy-6.08*bend;
    }
    return pose;
  }
  X.gardeneel = {
    custom(b, p, g, h) {
      const C = p.pal, t = g.t, anim = g.anim, f = g.f, lie = anim === 'sleep' || anim === 'lie';
      const loose=b.inset && (anim==='held'||anim==='jump'||anim==='fall');
      const sway=anim==='held'?g.swing*1.5:anim==='jump'?-f*4:f*2.6;
      const q=g.visit;
      const reach=15+Math.sin(t*.7)*1.2;
      // 根部留在沙窝内。遇到动静先退缩一下，再沿斜线探出来。
      const surface=q?reach-9.45*q.low-3.68*q.brace+(2.27+3.23*q.aim)*q.reach:reach;
      const len=q?Math.max(4,surface):p.burrowRise!=null?3+(reach-3)*p.burrowRise:lie?4:anim==='held'?22:loose?19:anim==='eat'?17:reach;
      const base = 27.5, pts = [];
      // 头先探向反侧，再沿弧线向身前卷成钩。最下段始终埋在沙里。
      const bend=p.eelRoll==null||q||loose?0:Math.sin(Math.PI*p.eelRoll)**2;
      if(bend){
        const d=4.64*bend,arm=10.82+5.66*bend,stem=len-10.82+1.82*bend;
        const sweep=-.53*bend,root=16+f*stem*Math.sin(sweep);
        for(let i=0;i<=52;i++){
          const a=i/52,k=(stem+arm)*a,u=Math.max(0,k-stem)/arm;
          const x=k<stem?16+f*k*Math.sin(sweep):root+f*arm*(Math.cos(sweep)-Math.cos(sweep+d*u))/d;
          const y=base-Math.min(stem,k)*Math.cos(sweep)-arm*(Math.sin(sweep+d*u)-Math.sin(sweep))/d;
          const sw=Math.sin(t*1.7-a*len*.22)*2.2*a;
          pts.push([x+(sw+f*3.6*a**2.2)*(1-bend),y+2.2*a**3*(1-bend)]);
        }
      }else for (let k = 0; k <= len; k += 0.5) {
        const a = k / len, sw = Math.sin(t * 1.7 - k * 0.22) * a * (lie ? 0.4 : 2.2);
        // 上半截向着脸的方向弯（问号形）
        const lean = Math.pow(a, 2.2) * (anim === 'eat' ? 6 : 3.6+(q?.lift||0)*2.64+(q?.ripple||0)*.431) * f;
        const drift=loose?(1-a)*(sway+Math.sin(t*2-k*.33)*1.8):0;
        pts.push([16 + sw + lean + drift, base - k + Math.pow(a, 3) * 2.2]);
      }
      const tap=eelReach(p,g,pts,loose),dir=tap?.face??f;
      // 离地时只露出收细的尾梢，沙洞留在沙里。
      if(!loose){
        h.ell(b, 16, base + 0.8, 5.2, 1.6, C.sand); h.ell(b, 16, base + 0.9, 3, 0.9, C.sandDark);
        burrow(b.fine,C,h,base+.63);
        if(g.keys){
          // 键盘靠在沙丘前面，键后仍能看到同一处洞口。
          h.ell(b,16,26.38,5.18,1.83,C.sand);
          h.ell(b,16,26.33,3.29,1.22,C.sandDark);
          if(b.fine)for(const [x,y] of [[23,51],[25,50],[38,50],[36,49]])b.fine.setOn(x,y,h.tint(C.sand,.6,1));
        }
      }
      // 身体：越往上越细一点
      pts.forEach(([x, y], i) => {
        const a=i/(pts.length-1), r=loose&&i<10?.62+i*.13:1.9-a*.3;
        h.ell(b,x,y,r,1,C.base);
        if(b.fine&&!loose)b.fine.setOn(2*(x-f*.95)-.5,2*y-.5,h.tint(C.base,.47,1));
      });
      const [hx0, hy0] = pts[pts.length - 1], hx = hx0 + dir * 1.2, hy = hy0 - 0.4;
      // 换向经过正中时仍给侧脸留足长度，否则一个像素的眼睛会占满整张脸。
      const profile=(dir<0?-1:1)*(.76+.24*Math.abs(dir));
      h.ell(b, hx, hy, 2.8, 2.2, C.base); h.ell(b, hx + profile * 2.2, hy + 0.6, 1.6, 1.2, C.base);
      // 斑点
      pts.forEach(([x, y], i) => { if (i % 5 === 2 && i > 3) b.setOn(Math.round(x + ((i * 3) % 2 ? 0.6 : -0.6)), Math.round(y), C.dark); });
      if(b.fine)for(let i=2;i<pts.length-3;i+=3){
        const [x,y]=pts[i];
        h.ell(b.fine,2*x-f,2*y,1.21,1.43,h.tint(C.dark,.29,1),true);
      }
      if(!loose)h.ell(b, 16, base + 1.2, 2.6, 0.7, C.sandDark);
      if(b.fine&&!loose){
        const f=b.fine;
        h.ell(f,32,57.3,5.94,1.21,C.sand);
        h.stitch(f,14,28.55,16.4,28.7,h.tint(C.sand,.52,1));
        h.ell(f,36,58,.86,.72,C.sandDark);
      }
      eelHead(b.fine,C,h,hx,hy,profile,g.keys?.down);
      if(g.keys?.down){
        const u=2*g.keys.x+1;
        h.ell(b,hx+dir*1.61,hy+2.49,1.82,1.91,C.base);
        if(b.fine){
          h.ell(b.fine,u,50.7,3.56,4.21,C.base);
          h.ell(b.fine,u,53.1,2.24,1.91,h.tint(C.base,.21,0),true);
        }
      }
      g.hx = hx; g.hy = hy;
      p.__geo = { kind: 'eel', hx, hy, f:dir<0?-1:1, hatX: hx, hatY: hy + 3 };
    },
    face(b, p, g, h) {
      const q = p.__geo, f = q.f || 1, ex = Math.round(q.hx + f * 0.6), ey = Math.round(q.hy - 0.6);
      h.drawEye(b, ex, ey, g.anim === 'sleep' ? 'closed' : p.eyes || 'open', p.look || [0, 0], f > 0, p.pal, p.pal.base);
      // 随水摆动时，嘴和下眼皮不能被各自的四舍五入压在同一格。
      const mx = Math.round(q.hx + f * 3.4), my = Math.max(ey+2,Math.round(q.hy+1.2));
      if(b.fine){
        const dip=g.keys?.down,tip=dip?2*g.keys.x+1+f*2:ex*2+(f>0?6:-5),v=2*ey+(dip?6:5);
        b.fine.set(tip,v-1,h.K);
        h.rect(b.fine,tip-(f>0?3:0),v,4,1,h.K);
        if(p.mouth==='open'||p.mouth==='chew')h.rect(b.fine,tip-(f>0?2:0),v+1,3,1,'#bd6353');
      }
      const sub=b.fine;b.fine=null;
      b.set(mx, my, p.mouth === 'open' || p.mouth === 'chew' ? '#6e2434' : h.K); b.set(mx - f, my, h.K);
      if(sub)b.fine=sub;
      return true;
    },
  };
  // 小鲨鱼的镰形尾鳍与鲸鲨的宽头、斑点。游动时先摆尾柄，尾尖再跟上。
  X.shark = {
    custom(b, p, g, h) {
      const C = p.pal, f = g.f, t = g.t, anim = g.anim, lie = anim === 'sleep' || anim === 'lie';
      const whale=p.coatKey==='whale', cruise=['walk','run','jump','fall'].includes(anim);
      const phase=t*(cruise?7:lie?1.25:3), bob=lie||anim==='held'?0:Math.round(Math.sin(t*1.6)*1.2)-2;
      const a=g.visit;
      const height=a?2.17*a.low+.686*a.brace-(1.667+2.19*a.aim)*a.lift:0;
      const [cy,ry,rx]=h.blobFit(g,p,(lie?22.6:18.4)+bob+height,lie?6.4:whale?7:7.6,whale?11.25:10);
      const cx=16+(g.jsk||0)*.5+(a?f*(1.53*a.reach-.641*a.brace):0), x=k=>cx-f*k;
      const roll=(g.swing||0)*f;
      const sway=(cruise?2:lie?.3:1)*Math.sin(phase)+roll*.58+(a?.ripple||0)*1.86;
      const tip=sway+(cruise?2:1)*Math.sin(phase-.75)+roll*.43+(a?1.69*a.settle*Math.sin(22.3*(a.t-.32)):0);
      const end=(whale?16.5:16)-Math.abs(tip)*.32;
      // 上、下叶共用尾柄，摆到两侧时仍有肌理相接。
      const stem=x(12), fork=cy+.32+sway;
      for(const d of [-1,1]){
        const u=x(end-.62),v=cy+tip+(d<0?-5.34:4.27);
        const n=Math.ceil(Math.max(Math.abs(u-stem),Math.abs(v-fork))*1.84);
        for(let j=0;j<=n;j++){
          const t=j/n,r=1.5-.757*t;
          h.ell(b,stem+(u-stem)*t,fork+(v-fork)*t,r,r,C.dark);
        }
      }
      h.poly(b,[[x(6),cy-2],[x(12),cy-1+sway],[x(end),cy-6+tip],[x(end-1.1),cy+tip],
        [x(end-.2),cy+5+tip],[x(12),cy+2+sway],[x(6),cy+4]],C.dark);
      h.poly(b,[[x(8),cy-2],[x(12),cy+sway],[x(end-.7),cy-5+tip],[x(13),cy+1+sway],[x(8),cy+2]],C.base);
      if (!g.keys) for(const d of [-1,1]) {
        const lift=lie?0:Math.round(Math.sin(phase+.9)*d*(cruise?1.7:.6)-d*(g.swing||0)*.7);
        const sweep=d===f?(whale?.93:.16)+(a?.reach||0)*1.56:0;
        h.poly(b,[[cx+d*(rx-2),cy+1],[cx+d*(rx+3-sweep),cy+5+lift+.53*sweep],
          [cx+d*(rx+.5-.79*sweep),cy+5.5+lift],[cx+d*(rx-4),cy+4]],C.dark);
      }
      const root=cy-ry, high=root-(whale||lie?3:5.4);
      h.poly(b,[[x(-2),root+2],[x(1),root-2],[x(4.4),high],[x(3.4),root-1],[x(5),root+2]],C.dark);
      h.poly(b,[[x(-1),root+1],[x(1.8),root-2.6],[x(3.4),high+1],[x(2),root+1]],C.base);
      h.ell(b, cx, cy, rx, ry, C.base);
      if(whale) for(const [dx,dy] of [[0,-6],[3,-5],[-4,-5],[-7,-4],[7,-4],[-9,-1],[8,-1],[-8,2],[8,2],[1,-4]]) {
        b.setOn(cx+dx,cy+dy,'#ccdae4');
      }
      if(b.fine){
        // 鳃裂在鳍根前，鲸鲨花点不随水光漂移。
        for(let i=0;i<3;i++){
          const u=cx-f*(rx-2.26-i*1.23),v=cy-.75-i*.34;
          h.stitch(b.fine,u,v,u-f*.52,v+1.86,h.tint(C.base,.36,0),C.base);
          h.stitch(b.fine,u+.37*f,v,u-.1*f,v+1.15,h.tint(C.base,.39,1),C.base);
        }
        h.stitch(b.fine,cx-2.56*f,cy-ry+1.71,cx+.26*f,cy-ry+1.26,h.tint(C.base,.37,1),C.base);
      }
      g.hx = cx + f * 0.8; g.hy = cy - 1.4;
      p.__geo = { kind: 'shark', cx, cy, rx, ry, whale, hatX: cx, hatY: cy - ry + 4 };
    },
    face(b, p, g, h) {
      const C = p.pal, q = p.__geo, lx = h.lookX(p), eyes = p.eyes || 'open', look = p.look || [0, 0];
      h.ell(b, q.cx, q.cy + 3, q.rx - 2.6, q.ry - 3.2, C.light, true);
      const ey = Math.round(g.hy), mx = Math.round(g.hx) + lx;
      h.drawEye(b, mx - 4, ey, eyes, look, true, C, C.base); h.drawEye(b, mx + 4, ey, eyes, look, false, C, C.base);
      const my = ey + 3;
      if (p.mouth === 'open' || p.mouth === 'yawn' || (p.mouth==='chew'&&Math.sin(g.t*10)>0)) { h.rect(b, mx - 3, my, 7, 2, '#6e2434'); if(!q.whale) for (let x = -3; x <= 3; x += 2) b.set(mx + x, my, '#ffffff'); }
      else { for (let x = -3; x <= 3; x++) b.set(mx + x, my + (Math.abs(x) === 3 ? -1 : 0), h.K); b.set(mx - 1, my + 1, '#ffffff'); b.set(mx + 1, my + 1, '#ffffff'); }
      for(const s of [-1,1]) {
        // 鳃盖轻轻张合，背色与腹色的分界沿侧线收尖。
        const open=Math.sin(g.t*3.1)>.36;
        for(let i=0;i<(open?2:1);i++) {
          const x=q.cx+s*(7.4+i*1.6);
          b.setOn(x,ey+1.7,C.dark); b.setOn(x,ey+2.7,C.dark);
          b.setOn(x-s,ey+3.7,C.light);
        }
      }
      return true;
    },
  };

  // ---------- 新来的：借用相近的画法 ----------
  X.arctichare = {
    as:'rabbit',
    geo(g) { g.hrx-=.45; g.brx+=.35; g.pawSpread+=.6; },
    ears(b,C,g,h) {
      // 黑色只在耳尖。迎风的那只耳朵随跑跳稍稍向外撇。
      for (const d of [-1,1]) {
        if (g.lie || g.ear==='relax') {
          const x=g.hx-7*g.f, y=g.hy-5+d*1.5;
          h.ell(b,x,y,6.1,1.9,C.base);
          h.ell(b,x-1.5*g.f,y,3.4,.8,C.dark);
          h.ell(b,x-5*g.f,y,1.6,1.4,C.inner,true);
          continue;
        }
        if(g.bow) {
          const k=g.fold, fore=d===g.f, a=k*(fore?1.34:1.525);
          const w=fore?1:1.32,len=10.95+k*(fore?2.4:-1.79);
          for(let i=0;i<14;i++){
            const u=i/13, x=g.hx+d*(3.2+w*u*(1-k))-g.f*(Math.sin(a)*len*u-.6*k*Math.sin(u*Math.PI));
            const y=g.hy-4.3-Math.cos(a)*len*u-(fore?1.86:0)*k;
            h.ell(b,x,y,i===13?1.21:1.73,1.49,i>=11?C.inner:C.base);
            if(i>0&&i<11)h.ell(b,x,y,.62,.78,C.dark,true);
          }
          continue;
        }
        const tilt=g.bound?2:g.ear==='back'?3:g.ear==='down'?5:d===g.f?0:1;
        const lift=d===g.f && g.t%6.6<.33 ? 1 : 0;
        const len=12-Math.floor(tilt*.7)-lift-(g.bound?Math.round(g.trail*.34):0);
        for (let i=0;i<len;i++) {
          const x=g.hx-.5+d*(3.2+i/len*(tilt+1))-g.f*(g.trail||0)*i/len, y=g.hy-4.3-i;
          const tip=i>=len-2;
          h.rect(b,x-1,y,3,1,tip?C.inner:C.base);
          if (!tip) b.set(x,y,C.dark);
          if (i===len-1) b.set(x,y-1,C.inner);
        }
      }
    },
    coat(b,C,g,h) {
      if (!g.lie) {
        h.ell(b,g.hx,g.hy+4.4,5.2,2.3,C.light,true);
        for (const d of [-1,1]) {
          b.setOn(g.hx+d*3,g.hy+6,C.dark); b.setOn(g.hx+d*2,g.hy+7,C.dark);
        }
      }
    },
  };
  X.marmot = {
    as:'hamster',
    mouth(b,p,g,h,mx,my) {
      const C=p.pal;
      h.rect(b,mx-1,my-1,3,1,C.nose); b.set(mx,my,C.nose);
      if (['none','open','yawn','smile','tongue','o'].includes(p.mouth)) return false;
      const y=my+(p.mouth==='chew' && Math.sin(g.t*15)>0?0:1);
      h.rect(b,mx-2,y,5,1,C.dark);
      h.rect(b,mx-1,y+1,2,1,'#fff8df'); b.set(mx,y+1,'#e3cfc5');
      return true;
    },
  };
  // 豪猪：刺猬的身体，背上竖着又长又粗的黑白长刺
  X.porcupine = { as: 'hedgehog' };
  X.brownbear = {
    ...X.polarbear,
    geo(g) { g.hrx+=1; g.brx+=1.4; g.bry+=.8; g.hx+=g.f*.3; },
    ears(b,C,g,h) { roundEars(b,C,g,h,2.8,6.1,5.4); },
    back(b,C,g,h) {
      if (g.stand) h.ell(b,g.bx-g.f*2.6,g.by-3.2,5.4,4,C.base);
    },
    coat(b,C,g,h) {
      muzzle(b,C,g,h,4,2.9,3.2,C.light);
      if (g.lie) return;
      for (const d of [-1,1]) {
        h.rect(b,g.hx-1+d*3.6,g.hy-3.7,2,1,C.light,true);
        h.rect(b,g.bx+d*2,g.by+g.bry-1,2,1,C.dark,true);
      }
      if(g.stand) for(let i=0;i<3;i++) b.setOn(g.bx-g.f*(3+i),g.by-5+i%2,C.light);
    },
  };
  X.albatross = bird('albatross');
  // 海獭：小圆耳朵、白白的脸、粗尾巴
  X.otter = {
    geo(g) {
      g.hrx-=.4;
      if(g.rest&&!g.lie) {g.pawSpread=2.15;g.pawY=22.35-g.inhale;}
      if(g.anim==='shell') Object.assign(g,{hx:16+g.f*5,hy:13.6,hrx:7.6,hry:6.2,bx:16-g.f*2,by:23,brx:9.4,bry:5.6,tailMode:'lie',paws:false});
    },
    ears(b, C, g, h) { roundEars(b, C, g, h, 1.4, 6, 4.6, false); },
    tail(b, C, g, h) { const side = -g.f; if (g.tailMode === 'lie') { h.ell(b, g.bx + side * 6, g.by + 3, 5, 1.4, C.base); return; } h.ell(b, g.bx + side * (g.brx + 2), g.by + 2.4, 4, 1.8, C.base); },
    coat(b,C,g,h,p) {
      const {hx,hy,f}=g;
      h.ell(b,hx+f*.6,hy+1.4,g.hrx-1.6,g.hry-1.8,C.light,true);
      bellyLight(b,C,g,h,.8);
      for (const d of [-1,1]) {
        b.setOn(hx+f*.8+d*4,hy+3,C.dark); b.setOn(hx+f*.8+d*5,hy+3.6,C.dark);
      }
      h.ell(b,hx+f*.5,hy+3.6,3.2,1.4,h.tint(C.light,.36,1),true);
      if(g.anim!=='shell')return;
      // 仰着把扇贝放在肚子上，一只爪扶稳，另一只举小石头轻敲。
      const k=p.pawStep||0, cx=16-f*3, cy=24, x=cx+f*(1-k*.5),y=cy-7+k*1.5;
      h.ell(b,cx-f*4,cy,2.5,2,C.dark);
      h.ell(b,cx+f*4,cy-1,2.2,2,C.dark);
      h.ell(b,cx,cy,4,3,h.K);
      h.ell(b,cx,cy-.3,3.4,2.2,'#ffb989');
      for(const i of [-2,0,2]) { b.set(cx+i,cy-2,'#ffe0b2'); b.set(cx+i/2,cy-1,'#cf6f5c'); }
      h.ell(b,x+f*2,y+1,2.6,2.1,C.paw);
      h.ell(b,x,y,2.5,1.9,h.K); h.ell(b,x,y-.2,1.8,1.3,'#788795'); b.set(x-1,y-1,'#c0d0d2');
      if(k===2) { b.set(cx-f*4,cy-4,'#ffe07a'); b.set(cx-f*5,cy-5,'#ffe07a'); }
    },
  };
  // 蝙蝠：一团小毛球 + 两只尖耳朵；飞的时候张开翅膀，在家里倒挂着、用翅膀裹住自己
  X.bat = {
    custom(b, p, g, h) {
      const C=p.pal,{t,anim,keys}=g;
      const hang=!keys && anim!=='held' && (p.hang||anim==='hang');
      const travel=!keys&&!hang&&g.swing==null&&p.deskTravel;
      const fly=!keys&&!hang&&(anim==='jump'||anim==='fall'||anim==='walk'||anim==='run'||p.struggle||p.flying);
      const q=listening(p,g,!hang&&!g.lie&&!keys&&g.swing==null&&!fly&&!travel);
      const move=travel?unfurl(travel.move):fly?1:0;
      const spread=move+.42*q.reach;
      const phase=t*(travel?.run?13.52:11.8);
      const beat=Math.sin(phase), elbow=Math.sin(phase+.91);
      const rest=21.6-g.inhale*.66+g.bite*.53+.73*q.bow-.57*q.reach+.33*q.nod;
      const cx=16+g.swayX*.75+g.f*(.39*q.peek+.24*move);
      const cy=hang?13:keys?19+g.dip*.6:g.lie?23-g.inhale*.52:rest+move*(17.16+elbow*.88-rest);
      const rx=6.6+g.inhale*.19, ry=5.8+g.inhale*.48;
      for (const d of [-1,1]) {
        const X=x=>cx+d*x;
        if (spread>0) {
          // 收翅从肘部开始，先收短上拍的翼展。指骨撑开的三弧翼膜随后才落下来。
          const open=spread;
          const bend=Math.max(0,-Math.cos(phase+.47));
          const length=7.34+(7.45-2.19*bend)*open;
          const wristX=5.96+(3.67-1.53*bend)*open;
          const wristY=cy-2.97+(-1.77+1.94*elbow)*open;
          const edge=cy+2.45+(-7.26+4.03*beat)*open;
          const hand=[X(wristX),wristY];
          const membrane=(k,y)=>[X(wristX+(length-wristX)*k),edge+y*open];
          const spur=membrane(.78,6.24), finger=membrane(.34,6.85);
          const notch=membrane(.56,4.35);
          h.poly(b,[[X(3.8),cy-2],hand,[X(length-1.04),edge+.04],[X(length),edge+.18],[X(length),edge+1.13],membrane(.85,3.42),spur,notch,
            finger,[X(7),cy+.88],[X(6),cy+3.48],[X(4.1),cy+1.56]],C.wing);
          h.poly(b,[[X(5),cy-2],hand,membrane(1,0),membrane(.55,2),[X(wristX),wristY+1.85]],C.base,true);
          h.poly(b,[hand,[X(wristX+.79),wristY+1.5],finger],C.dark,true);
          if(b.fine){
            h.stitch(b.fine,X(5.1),cy-1.64,...hand,C.light);
            h.stitch(b.fine,...hand,...membrane(.98,.41),h.tint(C.base,.33,1));
            for(const digit of [spur,notch,finger])
              h.stitch(b.fine,...hand,...digit,h.tint(C.wing,.36,1),C.wing);
          }
        }
        if (!spread&&g.swing!=null) {
          // 拎起时肘侧张开，膜尾垂下来，靠近摆动方向的一边先合拢。
          const wrist=cy-2+d*g.swing*.6, spread=11-d*g.swing*.73;
          const tip=cy+4+d*g.swing*.69;
          h.poly(b,[[X(4),cy-2],[X(spread-2),wrist-2],[X(spread),tip-3],[X(spread),tip+1],
            [X(9),tip-.4],[X(8.5),tip+2.5],[X(6),tip+1],[X(4),cy+2]],C.wing);
          h.poly(b,[[X(4),cy],[X(spread-2),wrist-2],[X(spread-1),wrist],[X(6),cy+1]],C.base);
          h.rect(b,X(spread-2),wrist,1,3,C.dark);
        } else if (!keys&&spread<1) {
          // 包裹身体的皱褶在起身时拉开。前臂随肩缩短，没有第二副翅膀留在腹侧。
          const lift=g.fan*d*g.f+q.peek*(d===g.f?.65:-.21),x=X(rx-1+Math.abs(lift)*.64);
          const y=Math.min(29.6-ry,cy+1-.82*lift)-1.62*spread;
          const height=ry*(1-.66*spread);
          h.ell(b,x,y,2.7-1.53*spread,height,C.wing);
          h.ell(b,x+d*1.2,y-.25,.8,height*.65,C.base,true);
          for(let j=0;j<2;j++)b.setOn(x+d*(1.5-j),y+2.6+j,C.dark);
          if(b.fine){
            const arc=h.tint(C.wing,.32,1);
            h.stitch(b.fine,x+.24*d,y-height+.74,x+1.96*d,y-3.18,arc,C.wing);
            h.stitch(b.fine,x+1.96*d,y-3.18,x+2.33*d,y+1.17,C.light);
            h.stitch(b.fine,x+1.95*d,y+1.17,x+1.32*d,y+4.25,arc,C.wing);
          }
          if(b.fine)for(const dir of [-1,1]){
            h.stitch(b.fine,x,y-height+1.25,x+d*dir*1.51,y+2.85,h.tint(C.wing,.28,1),C.wing);
            h.stitch(b.fine,x-.46*d,y-height+1.33,x+d*dir*1.11,y+3.27,h.tint(C.wing,.26,0),C.wing);
          }
        }
      }
      if(!hang&&!g.lie&&!keys&&g.swing==null&&move<1){
        const toe=29-4.7*move;
        for(const d of [-1,1]){
          const x=15.5+d*(2.64-.43*move);
          h.rect(b,x,cy+ry-1.6,1,Math.ceil(toe-cy-ry+1.61),C.dark);
          h.rect(b,x-1,toe,3,1,C.dark);
          b.setOn(x+d,toe,C.light);
        }
      }
      h.ell(b,cx,cy,rx,ry,C.base);
      const ed=hang?1:-1;
      for (const d of [-1,1]) {
        const fold=(g.ear==='relax'||g.lie ? 3 : 0)+(g.listen===d ? 1.4 : 0)
          +q.peek*(g.f===d?.37:1.68)+q.nod*.69+.86*q.bow+.52*move*Math.cos(phase-.66);
        const earX=5.53+fold,earY=10.66-fold;
        h.poly(b,[[cx+d,cy+ed*3.6],[cx+d*(earX-1.05),cy+ed*(earY-.16)],
          [cx+d*earX,cy+ed*earY],[cx+d*(earX+.32),cy+ed*(earY-.93)],[cx+d*5.2,cy+ed*2.4]],C.base);
        h.poly(b,[[cx+d*2.3,cy+ed*4],[cx+d*(5+fold),cy+ed*(9-fold)],[cx+d*4.8,cy+ed*3.4]],C.inner,true);
      }
      if (hang) { h.rect(b,cx-2,cy-ry-3,1,5,C.dark); h.rect(b,cx+1,cy-ry-3,1,5,C.dark); }
      g.hx=cx+g.f*.67*q.peek;
      g.hy=cy+(hang?1:-.6)+.57*q.nod-.49*q.peek+.42*q.bow-.27*q.reach;
      p.__geo={kind:'bat',cx,cy,rx,ry,hang,hatX:cx,hatY:cy-ry+4};
    },
    face(b,p,g,h) {
      const C=p.pal, q=p.__geo, eyes=p.eyes||'open', look=p.look||[0,0], ey=Math.round(g.hy), mx=Math.round(g.hx);
      const dir=q.hang?-1:1, my=ey+dir*2;
      h.ell(b,mx+.4,my+.5*dir,2.2,1.6,C.light,true);
      h.drawEye(b,mx-3,ey,eyes,look,true,C,C.base); h.drawEye(b,mx+3,ey,eyes,look,false,C,C.base);
      b.set(mx,my,C.nose); h.rect(b,mx-1,my+dir,3,1,C.dark);
      if(g.bite===2 || p.mouth==='yawn')b.set(mx,my+2*dir,'#ee7888');
      for (const d of [-1,1]) b.setOn(mx+d,my+2*dir,'#fff9e8');
      return true;
    },
  };

  PP.BEASTS = X;

  // ---------- 花色 ----------
  const P = (o) => Object.assign({ inner: '#f2a0a8', nose: '#3a2a2a', paw: o.base }, o);
  Object.assign(PP.SPR.PAL, {
    arctichare: { white: P({ base: '#f6f8fb', dark: '#c8d0dc', light: '#ffffff', paw: '#ffffff', inner: '#2a2a32', nose: '#e8a0ac', pattern: 'solid', name: '北极兔' }), shiny: P({ base: '#e8f4ff', dark: '#a8c8e8', light: '#ffffff', paw: '#ffffff', inner: '#7ab8e8', nose: '#e8a0c0', pattern: 'solid', name: '冰晶兔' }) },
    marmot: { brown: P({ base: '#a8804e', dark: '#6a4a2a', light: '#e8d0a8', paw: '#5a3a24', inner: '#c8907a', nose: '#3a2a1a', pattern: 'bib', name: '土拨鼠' }), shiny: P({ base: '#e8c8f0', dark: '#a880b8', light: '#fff4ff', paw: '#a880b8', inner: '#f0a8c8', nose: '#6a3a6a', pattern: 'bib', name: '香芋土拨鼠' }) },
    porcupine: { crested: P({ base: '#b0988a', dark: '#231c20', light: '#e0d0c4', spine: '#2a2420', tip: '#f4f0e8', paw: '#5a4a42', inner: '#c89090', nose: '#231c20', name: '豪猪' }), shiny: P({ base: '#d8c8f0', dark: '#1a1430', light: '#f4f0ff', spine: '#4a3a8a', tip: '#ffd84a', paw: '#8a7ab8', inner: '#e8a0c8', nose: '#1a1430', name: '金刺豪猪' }) },
    brownbear: { brown: P({ base: '#8a5a34', dark: '#5a3a22', light: '#c89a6a', paw: '#5a3a22', inner: '#a87050', nose: '#231c20', name: '棕熊' }), honey: P({ base: '#b8804a', dark: '#7a5030', light: '#e0b884', paw: '#7a5030', inner: '#c8906a', nose: '#231c20', name: '蜂蜜熊' }), shiny: P({ base: '#d8d8e0', dark: '#8a8a98', light: '#ffffff', paw: '#8a8a98', inner: '#e8b8c8', nose: '#3a3a48', name: '银熊' }) },
    albatross: { wandering: P({ base: '#fbfaf6', wing: '#4a4a52', dark: '#4a4a52', light: '#ffffff', paw: '#f0b8b0', nose: '#f0c8a0', tail: '#4a4a52', tail2: '#fbfaf6', name: '信天翁' }), shiny: P({ base: '#fff0d0', dark: '#8a6a3a', light: '#ffffff', paw: '#f0b8b0', nose: '#ffa860', tail: '#8a6a3a', name: '金翅信天翁' }) },
    otter: { sea: P({ base: '#7a5a42', dark: '#4a3424', light: '#e8dccb', paw: '#4a3424', inner: '#a87a60', nose: '#231c20', name: '海獭' }), shiny: P({ base: '#c8e0d8', dark: '#6a8a80', light: '#ffffff', paw: '#6a8a80', inner: '#e0b8c0', nose: '#2a3a36', name: '薄荷海獭' }) },
    bat: { brown: P({ base: '#6a5048', dark: '#2a1e1c', light: '#a88a7a', wing: '#3a2a2a', inner: '#c89090', nose: '#e8a0a8', name: '小蝙蝠' }), fruit: P({ base: '#c8783a', dark: '#4a2a1a', light: '#f0b878', wing: '#5a3424', inner: '#e0a080', nose: '#3a2018', name: '果蝠' }), shiny: P({ base: '#b8a8f0', dark: '#3a2a6a', light: '#e8e0ff', wing: '#5a4a9a', inner: '#f0b8e0', nose: '#ff9ac8', name: '星光蝙蝠' }) },
    lion: { male: P({ base: '#e0a85a', dark: '#6a3a1a', light: '#f8e2b8', paw: '#d89a4e', inner: '#c8784a', nose: '#5a3020', mane: '#a8582a', mane2: '#c8743a', name: '雄狮' }), lioness: P({ base: '#e4b46a', dark: '#6a3a1a', light: '#faead0', paw: '#dca45a', inner: '#c8784a', nose: '#5a3020', name: '母狮' }), shiny: P({ base: '#f4f0e6', dark: '#8a7a6a', light: '#ffffff', inner: '#f0b0a8', nose: '#6a4a3a', mane: '#e8d8b0', mane2: '#fff2d0', name: '白狮' }) },
    tiger: { bengal: P({ base: '#f0903a', dark: '#2a1a14', light: '#fff4e4', paw: '#f0a050', inner: '#f2b0a0', nose: '#d86a6a', name: '孟加拉虎' }), white: P({ base: '#f2f0ea', dark: '#3a3438', light: '#ffffff', paw: '#e8e6e0', inner: '#f2b8c0', nose: '#e08a9a', name: '白虎' }), shiny: P({ base: '#ffd84a', dark: '#6a3a10', light: '#fff8d0', inner: '#ffb0a0', nose: '#d86a6a', name: '金虎' }) },
    snowleopard: { snow: P({ base: '#d8d6cc', dark: '#4a4a52', light: '#f6f6f0', paw: '#e0ded4', inner: '#e8b8c0', nose: '#c88a9a', name: '雪豹' }), shiny: P({ base: '#c8d8ff', dark: '#4a5aa8', light: '#f0f4ff', inner: '#e8b8e0', nose: '#a88ad0', name: '星豹' }) },
    polarbear: { white: P({ base: '#f4f2ea', dark: '#c8c4b4', light: '#ffffff', paw: '#e8e4d8', inner: '#d8d0c0', nose: '#231c20', name: '北极熊' }), shiny: P({ base: '#ffe8f0', dark: '#e0a8c0', light: '#ffffff', inner: '#f8c8d8', nose: '#5a2a3a', name: '樱花熊' }) },
    arcticfox: { white: P({ base: '#f4f6fa', dark: '#c8d0dc', light: '#ffffff', paw: '#e0e6ee', socks: '#c8d0dc', inner: '#ffc4cc', nose: '#231c20', name: '北极狐' }), blue: P({ base: '#8a8a98', dark: '#5a5a6a', light: '#c8c8d4', paw: '#7a7a8a', socks: '#5a5a6a', inner: '#e8b0b8', nose: '#231c20', name: '蓝狐' }), shiny: P({ base: '#d8f0ff', dark: '#8ab8e0', light: '#ffffff', socks: '#8ab8e0', inner: '#ffc4dc', nose: '#3a4a6a', name: '极光狐' }) },
    fennec: { sand: P({ base: '#f0d6a8', dark: '#c8a070', light: '#fff4e0', paw: '#e8c890', socks: '#e0b880', inner: '#ffb8a8', nose: '#231c20', name: '耳廓狐' }), shiny: P({ base: '#ffe0ec', dark: '#e0a0b8', light: '#fff8fb', socks: '#e8b0c8', inner: '#ffb0c8', nose: '#5a2a3a', name: '樱花耳廓狐' }) },
    zebra: { plains: P({ base: '#f6f6f6', dark: '#231c20', light: '#ffffff', paw: '#3a3238', inner: '#c8a0a8', nose: '#231c20', muzzle: '#4a4248', name: '斑马' }), shiny: P({ base: '#fff6d0', dark: '#4a3a8a', light: '#ffffff', paw: '#4a3a8a', inner: '#e0a8c0', nose: '#231c20', muzzle: '#6a5aa8', name: '彩虹斑马' }) },
    antelope: { tan: P({ base: '#d8a060', dark: '#8a5a30', light: '#fbeedd', paw: '#6a4a30', horn: '#4a3a30', inner: '#f0b8a0', name: '羚羊' }), tibet: P({ base: '#e8d0b0', dark: '#a8805a', light: '#fff8ee', paw: '#8a6a4a', horn: '#3a3028', inner: '#f0c0b0', name: '藏羚羊' }), shiny: P({ base: '#c8e0ff', dark: '#5a7ab8', light: '#ffffff', paw: '#5a7ab8', horn: '#e8d080', inner: '#f0c0d8', name: '星羚' }) },
    deer: { fawn: P({ base: '#c8844a', dark: '#8a5230', light: '#fbecd8', paw: '#5a3a24', inner: '#f0b8a0', spots: true, name: '梅花鹿' }), buck: P({ base: '#b8743a', dark: '#7a4a28', light: '#f6e2c8', paw: '#5a3a24', inner: '#f0b8a0', antler: '#ecdcb8', name: '公鹿' }), shiny: P({ base: '#f4f0ff', dark: '#b8a8e0', light: '#ffffff', paw: '#b8a8e0', inner: '#f0c8e0', antler: '#ffe08a', spots: true, name: '月光鹿' }) },
    cow: { holstein: P({ base: '#ffffff', dark: '#231c20', light: '#ffffff', paw: '#3a3238', inner: '#ffb8c0', patch: '#2a2428', muzzle: '#ffb8c0', horn: '#f0e6c8', name: '奶牛' }), brown: P({ base: '#a86a3a', dark: '#5a3a20', light: '#f0dcc4', paw: '#4a3020', inner: '#ffb8c0', muzzle: '#f4d0c0', horn: '#f0e6c8', name: '黄牛' }), jersey: P({ base: '#c89a62', dark: '#6a4a2a', light: '#f4e4cc', paw: '#4a3424', inner: '#ffb8c0', muzzle: '#3a3238', horn: '#f0e6c8', name: '娟姗牛' }), shiny: P({ base: '#ffffff', dark: '#e05a9a', light: '#ffffff', paw: '#e05a9a', inner: '#ffb8d8', patch: '#ff8ac0', muzzle: '#ffd0e0', horn: '#ffe08a', name: '草莓奶牛' }) },
    yak: { black: P({ base: '#3a2e2a', dark: '#231c20', light: '#6a5a50', paw: '#231c20', horn: '#e8dcc0', inner: '#8a6a60', nose: '#120c0c', name: '黑牦牛' }), white: P({ base: '#ece6dc', dark: '#b8ae9e', light: '#ffffff', paw: '#8a8070', horn: '#c8b890', inner: '#e8c0b0', nose: '#5a4a40', name: '白牦牛' }), shiny: P({ base: '#4a3a8a', dark: '#2a2058', light: '#8a7ac8', paw: '#2a2058', horn: '#ffe08a', inner: '#b8a0e0', name: '星空牦牛' }) },
    alpaca: { cream: P({ base: '#f4ead8', dark: '#d8c6aa', light: '#fffaf0', paw: '#c8b494', inner: '#e8c8b0', nose: '#5a4a40', name: '奶油羊驼' }), brown: P({ base: '#b88a5a', dark: '#8a6440', light: '#e8cfa8', paw: '#6a4a30', inner: '#e8b8a0', nose: '#3a2a20', name: '棕羊驼' }), shiny: P({ base: '#ffd8ec', dark: '#f0b0d0', light: '#fff4fa', paw: '#e0a0c0', inner: '#ffc0d8', nose: '#6a3a50', name: '粉红羊驼' }) },
    sheep: { white: P({ base: '#f0e2d0', dark: '#c8b4a0', light: '#fff6ec', paw: '#5a4a44', wool: '#fbf8f0', woolShade: '#e4dccc', inner: '#f0b8b0', nose: '#6a4a48', name: '绵羊' }), blackface: P({ base: '#4a4046', dark: '#2a2428', light: '#6a6066', paw: '#2a2428', wool: '#f6f2e8', woolShade: '#dcd4c4', inner: '#8a6a70', nose: '#120c0c', name: '黑脸羊' }), shiny: P({ base: '#f0e2d0', dark: '#c8b4a0', light: '#fff6ec', paw: '#5a4a44', wool: '#d8f0ff', woolShade: '#a8d0f0', inner: '#f0b8b0', nose: '#6a4a48', name: '云朵羊' }) },
    hippo: { gray: P({ base: '#9a8aa8', dark: '#6a5a78', light: '#e8b8c0', paw: '#7a6a88', inner: '#e8a0b0', muzzle: '#b8a0bc', nose: '#3a2a3a', name: '河马' }), pygmy: P({ base: '#5a5a62', dark: '#3a3a42', light: '#c8a0a8', paw: '#4a4a52', inner: '#d8a0a8', muzzle: '#7a7078', nose: '#231c20', name: '倭河马' }), shiny: P({ base: '#ffb8d0', dark: '#e07a9a', light: '#fff0f4', paw: '#e08aa8', inner: '#ff8ab0', muzzle: '#ffd0e0', nose: '#8a2a4a', name: '粉红河马' }) },
    camel: { single: P({ base: '#d8a868', dark: '#a87840', light: '#f0d4a8', paw: '#a87840', inner: '#e0a890', nose: '#5a3a24', humps: 1, name: '单峰驼' }), bactrian: P({ base: '#a87a4a', dark: '#6a4a2a', light: '#d8b88a', paw: '#6a4a2a', inner: '#d8a088', nose: '#3a2418', humps: 2, name: '双峰驼' }), shiny: P({ base: '#fff0c8', dark: '#e0b860', light: '#ffffff', paw: '#e0b860', inner: '#f0c8a8', nose: '#8a5a20', humps: 2, name: '金骆驼' }) },
    monkey: { brown: P({ base: '#a8703a', dark: '#6a4220', light: '#f4d0b0', paw: '#8a5a2a', inner: '#e8a890', nose: '#6a4220', name: '小猴子' }), golden: P({ base: '#e8a03a', dark: '#a8601a', light: '#a8c0e8', paw: '#c8802a', inner: '#e8a890', nose: '#5a7aa8', name: '金丝猴' }), shiny: P({ base: '#f4f4f4', dark: '#a8a8a8', light: '#ffd8e0', paw: '#d8d8d8', inner: '#ffb0c0', nose: '#e08aa0', name: '雪猴' }) },
    meerkat: { sand: P({ base: '#c8a878', dark: '#5a4030', light: '#ecdcc0', paw: '#8a6a48', inner: '#e0b0a0', nose: '#231c20', name: '狐獴' }), shiny: P({ base: '#d8f0d0', dark: '#4a7a4a', light: '#f4fff0', paw: '#8ab88a', inner: '#e0c0c0', nose: '#231c20', name: '薄荷狐獴' }) },
    seal: { harbor: P({ base: '#9aa4ae', dark: '#6a7480', light: '#d8dee4', paw: '#6a7480', nose: '#231c20', name: '斑海豹' }), pup: P({ base: '#f6f6f2', dark: '#d0d4d8', light: '#ffffff', paw: '#c8ccd0', nose: '#231c20', name: '小白海豹' }), shiny: P({ base: '#b8a8f0', dark: '#7a6ac8', light: '#e8e0ff', paw: '#7a6ac8', nose: '#231c20', name: '紫海豹' }) },
    seagull: { gull: P({ base: '#ffffff', dark: '#a8b0bc', light: '#ffffff', paw: '#f0a040', nose: '#ffcf33', tail: '#4a4a52', tail2: '#a8b0bc', name: '海鸥' }), shiny: P({ base: '#fff4d0', dark: '#e0b860', light: '#ffffff', paw: '#f0a040', nose: '#ff8a5a', tail: '#a87a30', name: '金海鸥' }) },
    parrot: { macaw: P({ base: '#e8402a', dark: '#2a6ad0', light: '#ffd84a', paw: '#5a5a62', nose: '#f4f0e8', tail: '#2a6ad0', tail2: '#ffd84a', crest: '#e8402a', name: '金刚鹦鹉' }), green: P({ base: '#4ab84a', dark: '#2a7a3a', light: '#c8f07a', paw: '#8a8a92', nose: '#ff8a3a', tail: '#2a7ad0', tail2: '#4ab84a', crest: '#ffd84a', name: '绿鹦鹉' }), blue: P({ base: '#3a8ae0', dark: '#1a4aa8', light: '#ffd84a', paw: '#5a5a62', nose: '#231c20', tail: '#1a4aa8', tail2: '#3a8ae0', crest: '#3a8ae0', name: '蓝黄鹦鹉' }), shiny: P({ base: '#ff8ac8', dark: '#a85ae0', light: '#fff4a0', paw: '#8a8a92', nose: '#ffffff', tail: '#5ad1ff', tail2: '#ffcf33', crest: '#ffcf33', name: '彩虹鹦鹉' }) },
    gardeneel: { spotted: P({ base: '#f4f2ea', dark: '#231c20', light: '#ffffff', paw: '#f4f2ea', sand: '#d8c49a', sandDark: '#8a7a5a', name: '花园鳗' }), orange: P({ base: '#ff9a4a', dark: '#ffffff', light: '#ffd0a8', paw: '#ff9a4a', sand: '#d8c49a', sandDark: '#8a7a5a', name: '橙花园鳗' }), shiny: P({ base: '#c8f0ff', dark: '#5a8ae0', light: '#ffffff', paw: '#c8f0ff', sand: '#d8c49a', sandDark: '#8a7a5a', name: '星光花园鳗' }) },
    shark: { reef: P({ base: '#8a9cb0', dark: '#5a6c82', light: '#f0f4f8', paw: '#5a6c82', nose: '#231c20', name: '小鲨鱼' }), whale: P({ base: '#4a6a8a', dark: '#2a4a6a', light: '#e8f0f8', paw: '#2a4a6a', nose: '#231c20', name: '鲸鲨' }), shiny: P({ base: '#ff9ac0', dark: '#d85a8a', light: '#fff0f6', paw: '#d85a8a', nose: '#231c20', name: '粉红鲨' }) },
  });

  // ---------- 物种资料 ----------
  const CH = PP.CHRONO;
  const night = CH.noctur, day = CH.diurnal, dusk = CH.crepus, lazyCat = CH.curve((h) => (h >= 9 && h < 17 ? 0.75 : h >= 0 && h < 5 ? 0.5 : 0.12)); // 大猫：白天大半时间在睡
  const S = (name, coats, fav, favName, favIcon, chrono, speed, desc, sig, trick, lines, extra) => Object.assign({ name, coats, fav, favName, favIcon, chrono, speed, run: speed * 3.2, pitch: 600, roam: 0.6, bias: {}, trick, desc, sig, lines }, extra || {});
  const L = (greet, hungry, happy, idle, alone) => ({ greet, hungry, happy, idle, alone });
  Object.assign(PP.SPECIES, {
    lion: S('狮子', ['male', 'lioness'], 'treat_meat', '肉', 'meat', lazyCat, 30, '草原之王，其实一天要睡二十个小时', '白天在大石头上睡觉 · 傍晚巡视领地 · 吼一声整个草原都听得见', '吼一声', L(['（懒洋洋地抬头）', '嗷呜～', '来啦'], ['肚子咕咕叫', '想吃肉…'], ['呼噜…', '（打滚）'], ['这片草原都是我的', '好困…', '太阳真舒服', '（甩甩鬃毛）'], ['别吵，王在睡觉']), { pitch: 180, bias: { lazy: 0.5, extro: 0.1 } }),
    tiger: S('老虎', ['bengal', 'white'], 'treat_meat', '肉', 'meat', CH.foxy, 34, '雨林里独来独往的大猫，其实很喜欢泡水', '在雨林河边泡澡 · 悄悄埋伏 · 在大树上磨爪子', '扑一下', L(['嗷～', '（悄悄靠近）', '你好'], ['好饿…', '要去打猎了'], ['呼噜呼噜', '（翻肚皮）'], ['河水真凉快', '嘘…有东西', '这棵树好挠', '（舔爪子）'], ['让我一个人待会儿']), { pitch: 200, bias: { extro: -0.3, curious: 0.2 } }),
    snowleopard: S('雪豹', ['snow'], 'treat_meat', '肉', 'meat', CH.crepus, 34, '住在高山岩壁上的灰色幽灵，尾巴又长又蓬', '在岩壁上跳来跳去 · 用大尾巴盖住鼻子睡觉', '跳岩壁', L(['（从岩石后探头）', '…你好'], ['饿了…'], ['（尾巴卷卷）', '呼噜'], ['山上的风好大', '那只岩羊…', '尾巴好暖和'], ['（缩进尾巴里）']), { pitch: 260, bias: { timid: 0.4, extro: -0.4 } }),
    polarbear: S('北极熊', ['white'], 'treat_fish', '鱼', 'fish', CH.diurnal, 26, '雪原上最大的毛团子，游泳一流', '在冰窟窿边等鱼 · 在雪地里打滚 · 冬天窝在冰洞里', '雪地打滚', L(['（摇摇晃晃走过来）', '嗷～'], ['想吃鱼', '肚子空空'], ['（打滚）', '嘿嘿'], ['冰好凉快', '雪真软', '我好像又胖了'], ['我去冰洞里坐坐']), { pitch: 220, bias: { lazy: 0.3, playful: 0.3 } }),
    arcticfox: S('北极狐', ['white', 'blue'], 'treat_fish', '鱼', 'fish', CH.foxy, 40, '冬天一身白毛，在雪地里几乎看不见', '跟着北极熊捡剩饭 · 一头扎进雪里抓旅鼠', '扎雪堆', L(['（竖起耳朵）', '嘿～'], ['饿了'], ['（甩尾巴）'], ['雪下面有声音', '好冷但我不怕', '（蹦一下）'], ['我去雪洞里']), { pitch: 900, bias: { curious: 0.4, playful: 0.3 } }),
    fennec: S('耳廓狐', ['sand'], 'treat_berry', '浆果', 'berry', CH.noctur, 40, '耳朵比脸还大，能听见沙子底下的虫子', '白天躲在沙洞里 · 夜里出来听虫子 · 跳得特别高', '大耳朵转转', L(['（耳朵转过来）', '嘻～'], ['想吃浆果'], ['（原地跳）', '嘿嘿'], ['沙子底下有虫', '好热…', '月亮出来了'], ['我回洞里凉快']), { pitch: 1400, bias: { playful: 0.4, timid: 0.2 } }),
    zebra: S('斑马', ['plains'], 'treat_hay', '嫩草', 'hay', CH.diurnal, 40, '每一只的条纹都不一样，喜欢一大群待在一起', '在草原上吃草 · 去水塘喝水 · 站着睡觉', '甩尾巴', L(['嘶～', '（甩甩尾巴）'], ['想吃嫩草'], ['（踢踢腿）'], ['草好香', '大家都在哪', '那边有狮子吗'], ['我站着歇会儿']), { pitch: 500, bias: { extro: 0.3, timid: 0.3 } }),
    antelope: S('羚羊', ['tan', 'tibet'], 'treat_hay', '嫩草', 'hay', CH.diurnal, 50, '跑得飞快，一蹦能跳很高', '在草原上吃草 · 一受惊就蹦着跑 · 去水塘喝水', '弹跳', L(['（竖起耳朵）', '你好～'], ['饿了'], ['（原地蹦）'], ['风里有什么味道', '跑一圈去', '草真嫩'], ['（警惕地看看四周）']), { pitch: 800, bias: { timid: 0.5, playful: 0.2 } }),
    hippo: S('河马', ['gray', 'pygmy'], 'treat_melon', '西瓜', 'melon', CH.noctur, 22, '白天泡在水塘里只露鼻子，晚上上岸吃草', '泡在水里打哈欠 · 夜里上岸吃草 · 张大嘴巴', '大嘴巴', L(['（咕噜噜吐泡泡）', '哈～'], ['想吃西瓜'], ['（张大嘴）', '嘿嘿'], ['水里最舒服', '（打哈欠）', '晒一会儿就够了'], ['我泡着呢']), { pitch: 160, roam: 0.3, bias: { lazy: 0.5 } }),
    cow: S('奶牛', ['holstein', 'brown', 'jersey'], 'treat_hay', '干草', 'hay', CH.diurnal, 22, '慢悠悠的好脾气，嚼东西能嚼一整天', '在牧场吃草 · 躺下反刍 · 在牛棚里晒太阳', '哞一声', L(['哞～', '（慢慢走过来）'], ['哞…想吃草'], ['哞～～', '（甩尾巴）'], ['草真好吃', '（嚼嚼嚼）', '今天天气不错'], ['让我慢慢嚼']), { pitch: 200, roam: 0.35, bias: { lazy: 0.4, extro: 0.2 } }),
    yak: S('牦牛', ['black', 'white'], 'treat_hay', '干草', 'hay', CH.diurnal, 22, '高山上披着长毛的大块头，越冷越精神', '在高山草甸吃草 · 下雪也照样出门 · 长毛拖到地上', '甩长毛', L(['哞～', '（呼出白气）'], ['想吃草'], ['（甩甩毛）'], ['山上的草最香', '冷？不冷', '（呼——）'], ['我去避风的地方']), { pitch: 170, bias: { lazy: 0.2 } }),
    alpaca: S('羊驼', ['cream', 'brown'], 'treat_hay', '干草', 'hay', CH.diurnal, 30, '毛茸茸的高山居民，不高兴了会吐口水', '在高山上吃草 · 和大家挤在一起 · 生气会吐口水', '歪头', L(['（歪头）', '嗯～？'], ['饿饿'], ['（蹦一下）', '嘿～'], ['我的毛好蓬', '（歪头）', '那是什么'], ['哼']), { pitch: 700, bias: { curious: 0.4, extro: 0.2 } }),
    deer: S('小鹿', ['fawn', 'buck'], 'treat_berry', '浆果', 'berry', CH.crepus, 44, '森林里最轻的脚步，耳朵一直在转', '早晚出来吃嫩叶 · 去小溪喝水 · 一受惊就竖起白尾巴跑', '竖耳朵', L(['（耳朵转过来）', '…你好'], ['想吃浆果'], ['（轻轻蹦一下）'], ['树叶沙沙响', '小溪在那边', '（竖起耳朵）'], ['（躲进灌木丛）']), { pitch: 1000, bias: { timid: 0.5, curious: 0.2 } }),
    sheep: S('绵羊', ['white', 'blackface'], 'treat_hay', '嫩草', 'hay', CH.diurnal, 26, '一团会走路的云，喜欢跟着大家走', '在草地上吃草 · 挤成一团睡觉 · 跟着别人走', '咩一声', L(['咩～', '（蹭过来）'], ['咩…饿了'], ['咩咩～'], ['云和我一样白', '草真香', '大家去哪我去哪'], ['咩…']), { pitch: 900, bias: { extro: 0.3, timid: 0.2 } }),
    camel: S('骆驼', ['single', 'bactrian'], 'treat_hay', '干草', 'hay', CH.diurnal, 24, '沙漠里的老司机，驼峰里存着能量', '在绿洲喝水 · 嚼仙人掌 · 慢悠悠地走', '眨长睫毛', L(['（慢慢眨眼）', '你好～'], ['想喝水…'], ['（嚼嚼）'], ['沙子好烫', '再走一会儿就到绿洲了', '（嚼嚼嚼）'], ['我歇会儿']), { pitch: 240, bias: { lazy: 0.3 } }),
    monkey: S('猴子', ['brown', 'golden'], 'treat_banana', '香蕉', 'banana', CH.diurnal, 42, '雨林里最闹腾的家伙，一刻也停不下来', '在大树上荡来荡去 · 摘果子 · 给同伴理毛', '翻跟头', L(['吱吱！', '嘿嘿嘿'], ['香蕉！我要香蕉！'], ['吱吱吱！', '（翻跟头）'], ['那个果子是我的', '（挠挠头）', '树上好玩'], ['吱…']), { pitch: 1300, bias: { playful: 0.6, extro: 0.4, curious: 0.3 } }),
    parrot: S('鹦鹉', ['macaw', 'green', 'blue'], 'treat_seed', '坚果', 'seed', CH.earlyBird, 34, '雨林里最吵也最聪明的鸟，会学你说话', '在树上嗑坚果 · 学别的动物叫 · 天一亮就开始唱', '学说话', L(['你好你好！', '（歪头）'], ['坚果！坚果！'], ['嘎嘎！', '你好棒！'], ['嘎？', '你好你好', '（学猴子叫）'], ['嘎…']), { pitch: 1800, bias: { extro: 0.5, curious: 0.4 } }),
    meerkat: S('狐獴', ['sand'], 'treat_seed', '虫子', 'seed', CH.diurnal, 36, '沙漠里的哨兵，总有一只站岗放哨', '站起来放哨 · 挖洞 · 早上晒太阳取暖', '站岗', L(['（站起来看你）', '嘀！'], ['饿了'], ['（蹦一下）'], ['我来放哨', '沙子底下有虫', '太阳暖暖的'], ['（钻进洞里）']), { pitch: 1500, bias: { curious: 0.4, timid: 0.3, extro: 0.2 } }),
    seal: S('海豹', ['harbor', 'pup'], 'treat_fish', '鱼', 'fish', CH.chill, 20, '在海滩礁石上晒太阳的胖团子，下水就变灵活', '趴在礁石上晒太阳 · 下海抓鱼 · 拍肚子', '拍肚子', L(['（拍拍鳍）', '嗷～'], ['想吃鱼'], ['（拍肚子）', '嗷嗷'], ['太阳好暖', '（翻个身）', '海水真舒服'], ['我晒着呢']), { pitch: 500, bias: { lazy: 0.4, extro: 0.2 } }),
    seagull: S('海鸥', ['gull'], 'treat_fish', '鱼', 'fish', CH.earlyBird, 40, '海边的常客，看到吃的眼睛就亮', '在海浪边找吃的 · 站在木桩上 · 跟着渔船飞', '抢吃的', L(['嘎！', '（盯着你手里）'], ['有吃的吗'], ['嘎嘎！'], ['那是鱼吗', '风真大', '嘎？'], ['嘎…']), { pitch: 1600, bias: { greedy: 0.5, extro: 0.3 } }),
    gardeneel: S('花园鳗', ['spotted', 'orange'], 'treat_shrimp', '小虾', 'shrimp', CH.diurnal, 6, '一群住在沙子里的细长家伙，一害羞就缩回洞里', '从沙洞里探出身子吃浮游生物 · 一有动静就缩回去', '缩回去', L(['（探出头）', '…嗨'], ['想吃小虾'], ['（摇摆）'], ['水流好舒服', '（摇摆摇摆）', '那边有什么'], ['（缩回洞里）']), { pitch: 1700, roam: 0.05, bias: { timid: 0.6, extro: -0.2 } }),
    arctichare: S('北极兔', ['white'], 'treat_hay', '苔藓', 'hay', CH.noctur, 46, '冬天一身雪白，只有耳朵尖是黑的', '躲在雪窝里 · 刨开雪吃苔藓 · 一蹦好远', '蹦一下', L(['（耳朵转过来）', '你好～'], ['想吃东西'], ['（蹦）'], ['雪下面有吃的', '（竖耳朵）', '好冷但我有毛'], ['（缩进雪窝）']), { pitch: 1300, bias: { timid: 0.5 } }),
    albatross: S('信天翁', ['wandering'], 'treat_fish', '鱼', 'fish', CH.diurnal, 34, '翅膀张开比人还长，能在海上滑翔好几天', '在草巢里孵蛋 · 贴着海面滑翔 · 跳求偶舞', '展翅', L(['嘎——', '（张开大翅膀）'], ['想吃鱼'], ['（摇头晃脑）'], ['风真好', '我去海上转一圈', '（理羽毛）'], ['我在巢里']), { pitch: 700, bias: { lazy: 0.2 } }),
    marmot: S('土拨鼠', ['brown'], 'treat_seed', '嫩草', 'seed', CH.diurnal, 30, '站起来像根小柱子，会吹口哨放哨', '站在洞口放哨 · 吃嫩草 · 冬天冬眠', '吹口哨', L(['（站起来）', '啾——！'], ['饿了'], ['（打滚）'], ['我来放哨', '太阳好舒服', '啊——！'], ['（钻回洞里）']), { pitch: 1200, bias: { lazy: 0.3, curious: 0.2 } }),
    bat: S('蝙蝠', ['brown', 'fruit'], 'treat_berry', '果子', 'berry', CH.noctur, 40, '白天倒挂着睡觉，晚上出去抓飞虫', '倒挂在洞顶 · 夜里飞出去 · 天亮前回来', '倒挂', L(['（倒挂着眨眼）', '吱'], ['想吃虫子'], ['（扑扇翅膀）'], ['天黑了吗', '（倒过来看世界）', '外面有好多虫'], ['（用翅膀裹住自己）']), { pitch: 2000, roam: 0.5, bias: { timid: 0.3, curious: 0.3 } }),
    brownbear: S('棕熊', ['brown', 'honey'], 'treat_berry', '浆果', 'berry', CH.diurnal, 26, '冬天在洞里睡一整个冬天，春天醒来饿坏了', '在溪里等鱼 · 摘浆果 · 冬眠', '站起来', L(['（站起来看你）', '嗷～'], ['饿……'], ['（蹭蹭树）'], ['浆果在哪', '（嗅嗅）', '好困'], ['让我再睡会儿']), { pitch: 180, bias: { lazy: 0.4 } }),
    porcupine: S('豪猪', ['crested'], 'treat_berry', '果子', 'berry', CH.noctur, 22, '满身长刺，一紧张就竖起来沙沙响', '夜里出去啃树皮 · 在石缝里睡觉', '竖刺', L(['（抖抖刺）', '沙沙'], ['饿了'], ['（刺放下来）'], ['别摸我的刺', '（啃啃）', '洞里好凉快'], ['（竖起刺）']), { pitch: 900, bias: { timid: 0.4, extro: -0.2 } }),
    otter: S('海獭', ['sea'], 'treat_shrimp', '贝壳', 'shrimp', CH.diurnal, 34, '仰面漂在海上，用石头敲贝壳吃', '在浪里漂着 · 敲贝壳 · 抓着海带睡觉', '敲贝壳', L(['（漂过来）', '嘿～'], ['想吃贝壳'], ['（拍肚子）'], ['这块石头是我的', '（梳毛）', '浪好舒服'], ['（抓着海带睡）']), { pitch: 1100, bias: { playful: 0.5, extro: 0.3 } }),
    shark: S('鲨鱼', ['reef', 'whale'], 'treat_fish', '鱼', 'fish', CH.crepus, 36, '看起来凶，其实是个爱巡游的老实人', '在礁石边巡游 · 傍晚出来找吃的 · 绕着柳珊瑚转圈', '露背鳍', L(['（游过来）', '嗨～'], ['饿了…'], ['（转个圈）'], ['我不咬人的', '游一圈去', '（露出背鳍）'], ['我去深一点的地方']), { pitch: 260, bias: { curious: 0.3 } }),
  });
  const extra = ['lion', 'tiger', 'snowleopard', 'polarbear', 'arcticfox', 'fennec', 'zebra', 'antelope', 'hippo', 'cow', 'yak', 'alpaca', 'deer', 'sheep', 'camel', 'monkey', 'parrot', 'meerkat', 'seal', 'seagull', 'gardeneel', 'shark', 'arctichare', 'albatross', 'marmot', 'bat', 'brownbear', 'porcupine', 'otter'];
  for (const k of extra) if (!PP.SPECIES_LIST.includes(k)) PP.SPECIES_LIST.push(k);
  // 鸟、鳗、鲨鱼的走路方式
  PP.SPECIES.parrot.gait = 'hop'; PP.SPECIES.parrot.hopH = 8; PP.SPECIES.parrot.hopT = 0.3;
  PP.SPECIES.seagull.gait = 'hop'; PP.SPECIES.seagull.hopH = 6; PP.SPECIES.seagull.hopT = 0.3;
  PP.SPECIES.albatross.gait = 'hop'; PP.SPECIES.albatross.hopH = 5; PP.SPECIES.albatross.hopT = 0.3;
  PP.SPECIES.arctichare.gait = 'hop'; PP.SPECIES.arctichare.hopH = 7; PP.SPECIES.arctichare.hopT = 0.26;
  PP.SPECIES.meerkat.gait = 'hop'; PP.SPECIES.meerkat.hopH = 4; PP.SPECIES.meerkat.hopT = 0.22;
  // ---------- 动作风格：不同的动物能做的动作不一样 ----------
  // fixed：一直待在原地（花园鳗只会在洞里摇摆、缩回去）；swim：只会游；fly：会飞；heavy：大块头，不扑不跳不追球
  PP.MOTION = {
    gardeneel: 'fixed',
    shark: 'swim', turtle: 'swim', octopus: 'swim',
    bat: 'fly', albatross: 'fly', seagull: 'fly', parrot: 'fly',
    hippo: 'heavy', cow: 'heavy', yak: 'heavy', camel: 'heavy', brownbear: 'heavy', polarbear: 'heavy', sheep: 'heavy', alpaca: 'heavy', capybara: 'heavy', lion: 'heavy', seal: 'heavy', porcupine: 'heavy',
  };
  PP.motionOf = (sp) => PP.MOTION[sp] || 'normal';
  // 谁能跳上高处（石头、栅栏、屋顶、树屋）：小个子、猫科、会飞的；牛羊骆驼河马这些大块头不行
  const CLIMB = new Set(['cat', 'fox', 'arcticfox', 'fennec', 'snowleopard', 'tiger', 'monkey', 'parrot', 'seagull', 'albatross', 'bat', 'chick', 'dragon', 'meerkat', 'hamster', 'marmot', 'lion', 'penguin', 'turtle', 'otter', 'dog', 'rabbit', 'arctichare', 'deer', 'antelope']);
  PP.canClimb = (sp) => CLIMB.has(sp);
  // 谁会原地蹦起来（扑东西、开心跳）
  PP.canJump = (sp) => { const m = PP.motionOf(sp); return m === 'normal' || m === 'fly'; };
  // 每种风格不做的事
  PP.MOTION_NO = {
    fixed: ['wander', 'explore', 'play', 'cursor_play', 'seek_user', 'social', 'bug', 'ball', 'treat', 'holiday_food', 'gift', 'follow', 'zoomies'],
    swim: ['ball', 'bug', 'cursor_play', 'gift'],
    fly: ['ball'],
    heavy: ['ball', 'bug', 'cursor_play'],
    normal: [],
  };
})();
