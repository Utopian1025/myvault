// 像素渲染引擎：所有宠物外形都是程序化“画”出来的，
// 这样每只宠物的每个表情、姿势、视线都能实时组合，而不是死板的帧动画。
(function () {
  const PP = (window.PP = window.PP || {});
  const W = 32, H = 32;

  // ty：顶部留白（逻辑坐标 y=0 在存储的第 ty 行），防止长耳朵、跳起时被裁掉
  const PAD = 8;
  class Buf {
    constructor(w = W, h = H, ty = 0, inset = 0) {
      // 左右留出外描边。绘制与互动仍以原本的第 16 列为中心，raw 始终读存储坐标。
      this.w = w + 2 * inset; this.h = h + ty; this.ty = ty;
      this.inset = this.tx = inset;
      this.d = new Array(this.w * this.h).fill(null);
    }
    clone0() { const o = new Buf(this.w - 2*this.inset, this.h - this.ty, this.ty, this.inset); o.tx = this.tx; if(this.res)o.res=this.res; return o; }
    set(x, y, c) {
      x = Math.round(x) + this.inset; y = Math.round(y) + this.ty;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      this.d[y * this.w + x] = c;
      if(this.fine)this.dab(x-this.inset,y-this.ty,c);
    }
    dab(x,y,c,onlyOn=false) {
      const b=this.fine,d=b.d,k=2*((y+this.ty)*b.w+x+this.inset),m=k+b.w;
      if(!onlyOn||d[k])d[k]=c;
      if(!onlyOn||d[k+1])d[k+1]=c;
      if(!onlyOn||d[m])d[m]=c;
      if(!onlyOn||d[m+1])d[m+1]=c;
    }
    get(x, y) {
      x += this.inset; y += this.ty;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
      return this.d[y * this.w + x];
    }
    raw(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
      return this.d[y * this.w + x];
    }
    // 只在已有像素上绘制（用于花纹、肚皮）
    setOn(x, y, c) {
      x = Math.round(x); y = Math.round(y);
      if (this.get(x,y)!=null) this.d[(y+this.ty)*this.w+x+this.inset]=c;
      if (this.fine && x>=-this.inset && y>=-this.ty && x<this.w-this.inset && y<this.h-this.ty) this.dab(x,y,c,true);
    }
  }

  function ell(b, cx, cy, rx, ry, c, onlyOn) {
    // 极简宠物按半格重算每段轮廓，头、四肢与花色仍取同一份姿态。
    if(b.fine)ell(b.fine,cx*2,cy*2,rx*2,ry*2,c,onlyOn);
    // 像素中心采样。只在画布内测试，跳过框外空白及每格重复的坐标转换。
    const {d,w,h,inset,ty}=b;
    const x0=Math.max(-inset,Math.floor(cx-rx-.5)),x1=Math.min(w-inset-1,Math.ceil(cx+rx-.5));
    const y0=Math.max(-ty,Math.floor(cy-ry-.5)),y1=Math.min(h-ty-1,Math.ceil(cy+ry-.5));
    for(let y=y0;y<=y1;y++){
      const dy=(y+.5-cy)/ry, yy=dy*dy;
      if(yy>1)continue;
      let i=(y+ty)*w+x0+inset;
      for(let x=x0;x<=x1;x++,i++){
        const dx=(x+.5-cx)/rx;
        if(dx*dx+yy<=1&&(!onlyOn||d[i]!=null))d[i]=c;
      }
    }
  }
  function rect(b, x, y, w, h, c, onlyOn) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) onlyOn ? b.setOn(x + i, y + j, c) : b.set(x + i, y + j, c);
  }
  function poly(b, pts, c, onlyOn) {
    if(b.fine)poly(b.fine,pts.map(([x,y])=>[x*2,y*2]),c,onlyOn);
    // 扫描线只求一次各边与本行的交点，保持半格采样的左闭右开规则。
    const {d,w,h,inset,ty}=b, spans=[];
    let ymin=Infinity,ymax=-Infinity;
    for(const p of pts){ymin=Math.min(ymin,p[1]);ymax=Math.max(ymax,p[1]);}
    const y1=Math.min(h-ty,Math.ceil(ymax-.5));
    for(let y=Math.max(-ty,Math.ceil(ymin-.5));y<y1;y++){
      const py=y+.5,row=(y+ty)*w+inset;
      let n=0;
      for(let i=0,j=pts.length-1;i<pts.length;j=i++){
        const a=pts[i],z=pts[j];
        if((a[1]>py)===(z[1]>py))continue;
        const x=((z[0]-a[0])*(py-a[1]))/(z[1]-a[1])+a[0];
        let k=n++;
        while(k>0&&spans[k-1]>x){spans[k]=spans[k-1];k--;}
        spans[k]=x;
      }
      for(let i=0;i+1<n;i+=2){
        const start=row+Math.max(-inset,Math.ceil(spans[i]-.5));
        const end=row+Math.min(w-inset,Math.ceil(spans[i+1]-.5));
        for(let k=start;k<end;k++)if(!onlyOn||d[k]!=null)d[k]=c;
      }
    }
  }
  // 只按原始轮廓扩一圈，彩色边取下、左、右、上的第一个相邻材质。
  const _oc=new Map();
  function outline(b,col) {
    if(b.fine){outline(b.fine,col);if(!col)outline(b.fine,col);}
    // 上一行只需保留原来的颜色。下面和右边尚未写入，无需复制整张 40×40 画布。
    const {d,w}=b,above=new Array(w);
    let i=0;
    for(let y=0;y<b.h;y++) {
      let left=null;
      for(let x=0;x<w;x++,i++) {
        const current=d[i],up=above[x];
        above[x]=current;
        if(!current) {
          const next=d[i+w]||left||(x+1<w&&d[i+1])||up;
          if(next)d[i]=col||edgeTone(next);
        }
        left=current;
      }
    }
  }
  function edgeTone(next) {
    let edge=_oc.get(next);
    if(!edge) {
      const n=parseInt((next===OUT?OUT:tone(next,-.62)).slice(1),16);
      edge='#'+[16,8,0].map(shift=>Math.round(((n>>shift)&255)*.55+((0x2a1a30>>shift)&255)*.45).toString(16).padStart(2,'0')).join('');
      if(_oc.size>4096)_oc.clear();
      _oc.set(next,edge);
    }
    return edge;
  }
  function outlineSel(b) {outline(b,null);}
  // 风景色板的最近色会把暗粉和砖红重新拉到亮洋红、正红。只把这几档体色落回蔷薇、陶土和苔绿。
  const fieldDye={ '#e07a98':'#cf8292','#c8587a':'#a55b72','#c66252':'#b56755',
    '#d87c64':'#c77959','#b2d46a':'#abc77e','#98c65a':'#94b96d' };
  function sceneRim(b, p) {
    if (!p.scene || !PP.DIO) { outline(b, RIM); return; }
    const local=(!PP.G?.isle||p.folioPortrait)&&!p.custom&&desktopCoats.has(p.pal);
    for (let i=0;i<b.d.length;i++) {
      const v=b.d[i];
      if(v==null||v===OUT)continue;
      const ink=PP.DIO.qhex(v);
      b.d[i]=local&&fieldDye[ink]||ink;
    }
    outlineSel(b);
  }
  // 有边距的桌面画布能够容下整只宠物。先取实际轮廓，再一次搬运到新方向。
  // 先翻再平移会丢掉头顶留白里的长耳朵和向背后伸出的尾巴。
  function transformStamp(b,action,air,quarter,bounds,head=b.head,eyes=b.eyes) {
    if(!action&&(!bounds||bounds[0]>=20&&bounds[1]>=20&&bounds[2]>=39))return b;
    const r=b.res||1;
    if(!b.inset){
      switch(action) {
        case 'flipV': return shift(flipV(b),0,-2*r);
        case 'rotR': return shift(rot90(b,1),0,4*r);
        case 'rotL': return shift(rot90(b,-1),0,4*r);
        case 'buried': return buried(flipV(b));
        default: return b;
      }
    }
    const dir=action==='rotR'?1:action==='rotL'?-1:0;
    const dive=action==='buried';
    if(action&&!dir&&!dive&&action!=='flipV')return b;
    const {w,h,d,inset,ty}=b;
    let loX=w,hiX=-w,loY=h,hiY=-h;
    for(let i=0;i<d.length;i++)if(d[i]!=null){
      const x=i%w-inset,y=(i/w|0)-ty;
      if(x<loX)loX=x;if(x>hiX)hiX=x;
      if(y<loY)loY=y;if(y>hiY)hiY=y;
    }
    if(hiX<loX)return b;
    if(!action){
      // 放大并靠边时，只收回真正越出桌面的鬃毛或翼尖，不改变散步和交互的落点。
      const dx=Math.max(Math.ceil((16-bounds[0])*r)-loX,Math.min(0,Math.floor((16+bounds[1])*r)-1-hiX));
      const dy=Math.min(h-1-ty-hiY,Math.max(0,Math.ceil((31-bounds[2])*r)-loY));
      if(!dx&&!dy)return b;
      const moved=b.clone0();
      for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
        const col=d[(y+ty)*w+x+inset];
        if(col!=null)moved.set(x+dx,y+dy,col);
      }
      if(head)moved.head=[head[0]+dx/r,head[1]+dy/r];
      if(eyes)moved.eyes=eyes.map(([x,y])=>[x+dx/r,y+dy/r]);
      return moved;
    }
    // 一个直角加不超过 45° 的余角。依次沿行、列、行整格平移，保住眼白、角尖和花纹的原色与像素数。
    // 翻腾沿身体中心转，躺卧或滑行让实际最低的一点压住脚下那行像素。
    const spin=quarter!=null&&!dive,back=!spin&&!dir&&(!air||dive);
    const q=spin?Math.round(quarter):dir||(back?0:2),a=(spin?quarter-q:0)*Math.PI*.5;
    const k=-Math.tan(a*.5),s=Math.sin(a),cx=(loX+hiX)*.5,cy=(loY+hiY)*.5;
    const X=[1,0,-1,0][q&3],Y=[0,1,0,-1][q&3],K=back?-1:X;
    let left=w,right=-w,top=h,bottom=-h;
    const out=b.clone0();
    // 第一遍按真实外轮廓量界，第二遍落笔。脚垫、长耳和帽沿决定停在哪里。
    let u,v,ox=0,oy=0;
    function place(x,y){
      x-=cx;y-=cy;
      if(a){
        x+=Math.round(y*k);
        y+=Math.round(x*s);
        x+=Math.round(y*k);
      }
      u=X*x-Y*y;v=Y*x+K*y;
    }
    for(let pass=0;pass<2;pass++){
      for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
        const col=d[(y+ty)*w+x+inset];
        if(col==null)continue;
        place(x,y);
        if(pass){
          if(!dive||v+oy<=31*r)out.set(u+ox,v+oy,col);
        }else{
          if(u<left)left=u;if(u>right)right=u;
          if(v<top)top=v;if(v>bottom)bottom=v;
        }
      }
      if(!pass){
        const l=bounds?Math.max(-inset,Math.ceil((16-bounds[0])*r)):-inset;
        const t=bounds?Math.max(-ty,Math.ceil((31-bounds[2])*r)):-ty;
        const end=bounds?Math.min(w-inset,Math.floor((16+bounds[1])*r)):w-inset;
        ox=Math.max(l,Math.min(end-1-(right-left),Math.round(cx+left)))-left;
        oy=dive?47*r-cy:Math.max(t,Math.min(h-1-ty-(bottom-top),air?Math.round(cy+top):31*r-(bottom-top)))-top;
      }
    }
    const point=([x,y])=>{
      place(x*r-.5,y*r-.5);
      return [(ox+u+.5)/r,(oy+v+.5)/r];
    };
    if(head&&!dive){
      const center=point(head);
      // 把头锚放进真正的像素中心，避免半格落在透明区。蟹的眼柄之间原本就有少量空隙。
      const x=Math.floor(center[0]*r),y=Math.floor(center[1]*r);
      out.head=[(x+.5)/r,(y+.5)/r];
      if(!out.get(x,y)){
        let best=Infinity;
        for(let j=-2*r;j<=2*r;j++)for(let i=-2*r;i<=2*r;i++){
          const d=i*i+j*j;
          if(d<best&&out.get(x+i,y+j)){best=d;out.head=[(x+i+.5)/r,(y+j+.5)/r];}
        }
      }
    }
    if(eyes&&!dive)out.eyes=eyes.map(([x,y])=>{
      const mid=point([x+.5,y+.5]);
      if(a&&r===1){
        // 单格小眼转斜时，取这一只眼完整三格画面的中心，避免只用中央一格造成碰线。
        let l=w,end=-w,t=h,bot=-h;
        for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
          place(i,j);
          l=Math.min(l,u);end=Math.max(end,u);t=Math.min(t,v);bot=Math.max(bot,v);
        }
        return [Math.round((l+end)*.5+ox),Math.round((t+bot)*.5+oy)];
      }
      return mid.map(v=>Math.round(v-.5));
    });
    out.poseTransform=action;
    return out;
  }
  function flipV(b) {
    const o = b.clone0();
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const v = b.d[y * b.w + x]; if (v == null) continue;
      o.set(x - b.inset, H*(b.res||1) - 1 - (y - b.ty), v);
    }
    return o;
  }
  function rot90(b, dir) {
    const o = b.clone0();
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++) {
        const v = b.d[y * b.w + x];
        if (v == null) continue;
        const ly = y - b.ty;
        if (dir > 0) o.set(H*(b.res||1) - 1 - ly, x - b.inset, v);
        else o.set(ly, W*(b.res||1) - 1 - x + b.inset, v);
      }
    return o;
  }
  function shift(b, dx, dy) {
    const o = b.clone0();
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const v = b.d[y * b.w + x];
      if (v != null) o.set(x - b.inset + dx, y - b.ty + dy, v);
    }
    return o;
  }

  // ---------- 调色板（写实毛色，参考 Comnyang 的自然花色） ----------
  const OUT = '#231c20';
  const RIM = '#e7dcc8';
  // pattern: solid | tabby | mackerel | point | tux | patches
  const PAL = {
    cat: {
      orange:   { base: '#e8893c', dark: '#b8592a', light: '#f9d7ad', paw: '#f3b77c', inner: '#f2a3a0', nose: '#e2747c', pattern: 'tabby', name: '橘猫' },
      mackerel: { base: '#968a80', dark: '#4a413c', light: '#ffffff', paw: '#ffffff', inner: '#e8a8ae', nose: '#f08a9a', pattern: 'mackerel', name: '狸花' },
      siamese:  { base: '#f1e7da', dark: '#5b4239', light: '#fbf6ef', paw: '#5b4239', inner: '#7a5a50', nose: '#3c2c28', pattern: 'point', name: '暹罗' },
      black:    { base: '#2b2830', dark: '#1c1a20', light: '#3a3640', paw: '#2b2830', inner: '#6a5060', nose: '#4a3a44', pattern: 'solid', name: '小黑' },
      tux:      { base: '#2e2b33', dark: '#1c1a20', light: '#ffffff', paw: '#ffffff', inner: '#d89aa6', nose: '#f08a9a', pattern: 'tux', name: '奶牛猫' },
      shiny:    { base: '#b9a6f4', dark: '#7d63d6', light: '#f6f0ff', paw: '#f6f0ff', inner: '#ffc2dd', nose: '#ff8ec2', pattern: 'tabby', name: '星云猫' },
    },
    dog: {
      red:   { base: '#d98a46', dark: '#b06a32', light: '#fbefdf', paw: '#fbefdf', inner: '#f0c49a', nose: '#231c20', pattern: 'urajiro', name: '赤柴' },
      black: { base: '#34303a', dark: '#24212a', light: '#f3e4cf', paw: '#f3e4cf', inner: '#6e6270', nose: '#16131a', pattern: 'urajiro', brows: '#d9a46a', name: '黑柴' },
      white: { base: '#f6efe4', dark: '#dccbb2', light: '#ffffff', paw: '#ffffff', inner: '#efcfb0', nose: '#231c20', pattern: 'solid', name: '白柴' },
      shiny: { base: '#79c4f0', dark: '#4b92c8', light: '#effaff', paw: '#effaff', inner: '#ffe08a', nose: '#203a66', pattern: 'urajiro', name: '天空柴' },
    },
    rabbit: {
      white: { base: '#f7f3ef', dark: '#d9d0c8', light: '#ffffff', paw: '#ffffff', inner: '#f2a9b6', nose: '#ea8396', pattern: 'solid', name: '小白兔' },
      gray:  { base: '#a59c97', dark: '#7a716d', light: '#ece6e2', paw: '#ece6e2', inner: '#e7a9b2', nose: '#d97f8e', pattern: 'bib', name: '灰兔' },
      dutch: { base: '#5e4a40', dark: '#3e302a', light: '#ffffff', paw: '#ffffff', inner: '#d9a0a6', nose: '#e08a96', pattern: 'dutch', name: '熊猫兔' },
      shiny: { base: '#ffcfe6', dark: '#ef98c4', light: '#fff6fb', paw: '#fff6fb', inner: '#a9ddff', nose: '#ff78b0', pattern: 'solid', name: '樱花兔' },
    },
    hamster: {
      gold:    { base: '#e3a65e', dark: '#b97b3c', light: '#fff5e8', paw: '#f6c8b8', inner: '#f2a6a6', nose: '#e8818f', pattern: 'bib', name: '金丝熊' },
      silver:  { base: '#a9a6b6', dark: '#76738a', light: '#fbfaff', paw: '#f6c8c8', inner: '#eeb0bc', nose: '#e0889a', pattern: 'bib', name: '银狐' },
      pudding: { base: '#f0cf72', dark: '#cfa848', light: '#fffbe6', paw: '#f6c8b8', inner: '#f2aea2', nose: '#e88b90', pattern: 'bib', name: '布丁' },
      shiny:   { base: '#98e6bd', dark: '#5fbf8e', light: '#f2fff7', paw: '#ffc8d8', inner: '#ffb8d0', nose: '#ff86ac', pattern: 'bib', name: '薄荷鼠' },
    },
    penguin: {
      classic: { base: '#2c3548', dark: '#1d2433', light: '#fbfcff', paw: '#f0963a', inner: '#f0963a', nose: '#f0963a', name: '小企鹅' },
      emperor: { base: '#363f54', dark: '#222838', light: '#fbfcff', paw: '#f0a03a', inner: '#f0a03a', nose: '#f0a03a', neck: '#ffcf5a', name: '帝企鹅' },
      fluffy:  { base: '#8f8c94', dark: '#6a6770', light: '#d8d6dc', paw: '#4a4650', inner: '#4a4650', nose: '#2a2630', name: '毛球企鹅宝宝', baby: true },
      shiny:   { base: '#f39572', dark: '#d0654a', light: '#fff8ee', paw: '#ffd24a', inner: '#ffd24a', nose: '#ffd24a', name: '晚霞企鹅' },
    },
    fox: {
      red:    { base: '#e2793a', dark: '#b8582a', light: '#fdf3e8', paw: '#3c2a2c', inner: '#f7cfa6', nose: '#231c20', socks: '#3c2a2c', name: '赤狐' },
      arctic: { base: '#f1f3f8', dark: '#cfd5e2', light: '#ffffff', paw: '#e2e6ef', inner: '#e3d4e3', nose: '#33303a', socks: '#dde2ec', name: '北极狐' },
      silver: { base: '#5e5868', dark: '#403b48', light: '#e6e3eb', paw: '#25212a', inner: '#9a8ca2', nose: '#17141b', socks: '#25212a', name: '银狐' },
      shiny:  { base: '#f7c33e', dark: '#d8941c', light: '#fffae4', paw: '#c4642a', inner: '#ff9acc', nose: '#6a3210', socks: '#c4642a', name: '金狐' },
    },
    frog: {
      green:  { base: '#7cc35a', dark: '#4f8f3a', light: '#eaf6c6', paw: '#6fb04f', inner: '#ff9aa8', nose: '#3d6e2c', name: '小青蛙' },
      tree:   { base: '#9be36a', dark: '#5fae3c', light: '#fbffe4', paw: '#ff9a3c', inner: '#ff9aa8', nose: '#3d6e2c', name: '树蛙' },
      dart:   { base: '#4f8de8', dark: '#1f2a4a', light: '#bfe0ff', paw: '#2f5fb8', inner: '#ff9aa8', nose: '#1f2a4a', pattern: 'spots', name: '蓝箭毒蛙' },
      shiny:  { base: '#f5c84a', dark: '#c98a1c', light: '#fff6d0', paw: '#e8a830', inner: '#ff8fb0', nose: '#8a5a10', name: '金蛙' },
    },
    chick: {
      yellow: { base: '#ffd84a', dark: '#e8ae22', light: '#fff4b8', paw: '#f08a2a', inner: '#ff9aa8', nose: '#f08a2a', name: '小黄鸡' },
      brown:  { base: '#d79a5a', dark: '#a8683a', light: '#f6dcb8', paw: '#e07a2a', inner: '#ff9aa8', nose: '#e07a2a', name: '小麻鸡' },
      white:  { base: '#fbf8f0', dark: '#dcd6c8', light: '#ffffff', paw: '#f08a2a', inner: '#ff9aa8', nose: '#f08a2a', comb: '#ff4a4a', name: '小白鸡' },
      shiny:  { base: '#ffc2dc', dark: '#ee8ab6', light: '#fff2f8', paw: '#ff9a4a', inner: '#ff7aa8', nose: '#ff9a4a', name: '樱花鸡' },
    },
    duck: {
      white:   { base: '#f8f6f0', dark: '#d9d2c4', light: '#ffffff', paw: '#f5a03a', inner: '#ff9aa8', nose: '#f5a03a', name: '大白鸭' },
      mallard: { base: '#b19a80', dark: '#7a6450', light: '#e8dccb', head: '#2f7a4a', ring: '#ffffff', paw: '#f5a03a', inner: '#ff9aa8', nose: '#e8c03a', name: '绿头鸭' },
      yellow:  { base: '#ffdc4a', dark: '#eab028', light: '#fff4b8', paw: '#f5a03a', inner: '#ff9aa8', nose: '#f58a2a', name: '小黄鸭' },
      shiny:   { base: '#a8d8ff', dark: '#6aa8e0', light: '#eef8ff', paw: '#ffb04a', inner: '#ff9aa8', nose: '#ffb04a', name: '天空鸭' },
    },
    pig: {
      pink:   { base: '#f7b8bc', dark: '#e2939a', light: '#ffdadc', paw: '#e88f98', inner: '#e8848e', nose: '#f39aa3', name: '小粉猪' },
      black:  { base: '#4c4450', dark: '#332d36', light: '#6a6070', paw: '#2c262e', inner: '#8a6a78', nose: '#6e5e70', name: '小黑猪' },
      spotty: { base: '#f8d2c8', dark: '#6a4a40', light: '#fff0ea', paw: '#e8a89c', inner: '#ec9a94', nose: '#f0a8a0', pattern: 'spots', name: '花猪' },
      shiny:  { base: '#c9b2ff', dark: '#9a7ae8', light: '#efe8ff', paw: '#a88ae8', inner: '#ff9acc', nose: '#e0b2ff', name: '梦幻猪' },
    },
    capybara: {
      brown:  { base: '#a6784c', dark: '#5a3e28', light: '#c49a6c', paw: '#6e4c32', inner: '#7a5434', nose: '#4a3222', name: '卡皮巴拉' },
      honey:  { base: '#c8945a', dark: '#6e4a2a', light: '#e2b882', paw: '#8a5e36', inner: '#946640', nose: '#56381e', name: '蜂蜜卡皮' },
      shiny:  { base: '#8fc0a8', dark: '#3e6a56', light: '#c2e2d0', paw: '#567e6a', inner: '#5e8a74', nose: '#2e4a3c', name: '抹茶卡皮' },
    },
    hedgehog: {
      brown:  { base: '#f2dcbc', dark: '#4e3628', light: '#fff4e4', spine: '#8a6448', tip: '#d8b894', paw: '#d8b898', inner: '#e8a8a8', nose: '#231c20', name: '小刺猬' },
      white:  { base: '#fbf2e8', dark: '#8a7a70', light: '#ffffff', spine: '#d8cfc6', tip: '#ffffff', paw: '#e8d0c0', inner: '#f0b0b0', nose: '#3a2a2a', name: '雪白刺猬' },
      shiny:  { base: '#fff0c8', dark: '#6a4a8a', light: '#ffffff', spine: '#9a7ad8', tip: '#e2d4ff', paw: '#f0d8b8', inner: '#ffb0c8', nose: '#3a2a4a', name: '星空刺猬' },
    },
    dragon: {
      mint:  { base: '#74cfa0', dark: '#45a476', light: '#fff0b0', paw: '#45a476', inner: '#ffd17a', nose: '#2f6a50', name: '小龙' },
      shiny: { base: '#f58aa4', dark: '#d35676', light: '#fff0b0', paw: '#d35676', inner: '#ffe07a', nose: '#842c46', name: '樱龙' },
    },
    // ---- 海底的伙伴 ----
    turtle: {
      green: { base: '#8cc878', dark: '#5a9a54', light: '#e8f2c8', paw: '#7ab868', inner: '#ff9aa8', nose: '#3e6e38', shell: '#7a5a3a', shell2: '#a8804a', rim: '#c8a060', name: '小海龟' },
      hawks: { base: '#c8b888', dark: '#8a7a58', light: '#f4ecd0', paw: '#b8a878', inner: '#ff9aa8', nose: '#5a4a30', shell: '#6a3e22', shell2: '#c8843a', rim: '#e8b060', name: '玳瑁' },
      shiny: { base: '#a8e0f0', dark: '#6ab0d0', light: '#f0fbff', paw: '#98d0e8', inner: '#ff9acc', nose: '#3a6a8a', shell: '#4a5ab8', shell2: '#8a9aff', rim: '#c8d0ff', name: '星海龟' },
    },
    crab: {
      red:    { base: '#ec6a4a', dark: '#b8402a', light: '#ffd0b8', paw: '#d8553a', inner: '#ff9aa8', nose: '#8a2a1a', name: '小螃蟹' },
      hermit: { base: '#f0a050', dark: '#c0702a', light: '#ffe2b8', paw: '#e08a3a', inner: '#ff9aa8', nose: '#8a4a1a', name: '寄居蟹', hermit: true, shellCol: '#f4e2c8' },
      blue:   { base: '#5a9ae0', dark: '#2e62a8', light: '#d0e8ff', paw: '#4a86cc', inner: '#ff9aa8', nose: '#1a3a6a', name: '蓝蟹' },
      shiny:  { base: '#ffd84a', dark: '#d8a020', light: '#fff6c8', paw: '#f0c030', inner: '#ff9aa8', nose: '#8a6010', name: '金蟹' },
    },
    octopus: {
      pink:   { base: '#f28aa8', dark: '#c85a7a', light: '#ffd6e2', paw: '#e07898', inner: '#ff9aa8', nose: '#8a2a4a', name: '小章鱼' },
      orange: { base: '#f2964a', dark: '#c8682a', light: '#ffdcb8', paw: '#e0843a', inner: '#ff9aa8', nose: '#8a3a1a', name: '橘章鱼' },
      purple: { base: '#a88ae0', dark: '#7458b8', light: '#e8dcff', paw: '#9478d0', inner: '#ff9acc', nose: '#3a2a6a', name: '紫章鱼' },
      shiny:  { base: '#7ae0d0', dark: '#3aa898', light: '#e0fff8', paw: '#5ad0c0', inner: '#ffb0d0', nose: '#1a5a50', name: '荧光章鱼' },
    },
  };

  const K = OUT;
  const CUSTOM = new Set(['penguin', 'hamster', 'frog', 'chick', 'duck', 'hedgehog', 'turtle', 'crab', 'octopus']);

  // ---------- 主绘制 ----------
  // p = {species, pal, facing, anim, t, eyes, look:[x,y], mouth, blush, ears, wag, hat, cheeks, stretch, knead}
  function mirrorX(b) {
    const o = b.clone0();
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) o.d[y * b.w + (b.w - 1 - x)] = b.d[y * b.w + x];
    return o;
  }

  // ---------- 拟人的刺猬（只在浮岛里）：两条腿站着，像个小人儿一样在家里生活 ----------
  // 比例按真人来：头约占三分之一，刺从头顶一直长到后背（像一头刺刺的头发），穿白衬衫 + 背带裤 + 小皮鞋
  // 画布比普通的高：往上多留 16 行，宽 40（左右各多 4），脚底还在第 31 行，所以放在世界里位置不变
  const HUMAN = new Set(['hedgehog']);
  const _hcache = new Map();
  function drawHumanHedgehog(p) {
    const C = p.pal, f = p.facing >= 0 ? 1 : -1, t = p.t || 0, a = p.anim || 'idle';
    const key = [C.spine, C.base, f, a, Math.floor(t * 8) % 8, p.eyes, p.mouth, p.blush ? 1 : 0, p.back ? 1 : 0].join('|');
    let hb = _hcache.get(key); if (hb) return hb;
    const b = new Buf(40, 32, 16); b.tx = 4;
    const X = (x) => 20 + x * f; // 以身体中线为 0，朝向 f 那边为正
    const SH = '#f4ece0', SH2 = '#d8ccb8', OV = '#4f73b8', OV2 = '#3a5690', SHOE = '#5a3a28', SK = C.paw || C.base;
    // 姿势参数
    let bob = Math.sin(t * 2.1) > 0.2 ? 0.5 : 0, lean = 0, legA = 0, armA = 0, sit = false, jump = false, eat = false, curl = false, arms = 'down';
    if (a === 'walk') { const s = Math.sin(t * 9); legA = s * 2.2; armA = -s * 1.8; bob = Math.abs(Math.cos(t * 9)) * 0.8; }
    else if (a === 'run') { const s = Math.sin(t * 14); legA = s * 3.4; armA = -s * 2.8; bob = Math.abs(Math.cos(t * 14)) * 1.2; lean = 1.5; }
    else if (a === 'jump' || a === 'fall') { jump = true; arms = 'up'; }
    else if (a === 'sit' || a === 'lie' || a === 'knead' || a === 'type' || a === 'think' || a === 'groom') sit = true;
    else if (a === 'eat' || a === 'drink') eat = true;
    else if (a === 'sleep' || a === 'curl' || a === 'roll' || a === 'held') curl = true;
    if (curl) { // 睡觉 / 被拎起来：还是缩成一个刺球（刺猬的本色）
      const cx = 20, cy = 23.5, r = 7.6;
      spikes(b, cx, cy, r + 0.6, r - 0.2, C.spine, 0, Math.PI * 2, 20); ell(b, cx, cy, r, r - 0.6, C.spine);
      for (let i = 0; i < 9; i++) { const an = i / 9 * 6.283 + 0.3; rect(b, Math.round(cx + Math.cos(an) * 4.5), Math.round(cy + Math.sin(an) * 4), 1, 1, C.tip || C.light); }
      ell(b, X(3.2), cy + 2.5, 2.6, 2, C.base); rect(b, Math.round(X(5.2)), Math.round(cy + 2), 1, 1, C.nose || K);
      volume(b); outlineSel(b); _hcache.set(key, b); if (_hcache.size > 300) _hcache.delete(_hcache.keys().next().value); return b;
    }
    if (p.back && !sit) return humanBack(b, p, C, t, a, legA, armA, bob, jump, key); // 第三人称从背后看：画背影
    const top = sit ? 6 : 0; // 坐下：整个人往下矮 6 行
    const hipY = 19 + top - bob * 0.5, shY = 8 + top - bob, headY = 0.5 + top - bob;
    const lx = lean; // 前倾：上半身往前
    // ---- 后面那条胳膊（远的一侧，颜色暗一点） ----
    const arm = (side, swing) => { const sx = X(-0.5 + lx * 0.6) + side * f * 0, y0 = shY + 1.5;
      let ex, ey, hx, hy;
      if (arms === 'up') { ex = X(1 + side * 2.5); ey = y0 - 4; hx = X(1.5 + side * 3); hy = y0 - 8; }
      else if (eat && side > 0) { ex = X(3.5); ey = y0 + 3; hx = X(5); hy = headY + 5; }
      else if (sit) { ex = X(1.5 + side); ey = y0 + 4.5; hx = X(3.5 + side); hy = y0 + 7; }
      else { ex = X(swing * 0.6 + side * 0.4 + lx * 0.4); ey = y0 + 4.5; hx = X(swing + side * 0.4 + lx * 0.5); hy = y0 + 8.5; }
      return { sx, y0, ex, ey, hx, hy }; };
    const drawArm = (A, dark) => { const col = dark ? SH2 : SH, sk = dark ? tone(SK, -0.12) : SK;
      poly(b, [[A.sx - 1.4, A.y0], [A.sx + 1.4, A.y0], [A.ex + 1.3, A.ey], [A.ex - 1.3, A.ey]], col);
      poly(b, [[A.ex - 1.2, A.ey], [A.ex + 1.2, A.ey], [A.hx + 1, A.hy], [A.hx - 1, A.hy]], col);
      ell(b, A.hx, A.hy + 0.6, 1.5, 1.4, sk); };
    const far = arm(-1, -armA), near = arm(1, armA);
    drawArm(far, true);
    // ---- 腿：背带裤 + 鞋 ----
    const leg = (side, sw, dark) => { const col = dark ? OV2 : OV, hx0 = X(side * 1.6 + lx * 0.3);
      if (sit) { const ky = hipY + 1; poly(b, [[hx0 - 1.8, hipY - 1], [hx0 + 1.8, hipY - 1], [X(6 + side * 0.5), ky + 1.5], [X(6 + side * 0.5), ky - 1.5]], col); rect(b, Math.round(Math.min(X(6), X(8))), Math.round(ky - 1.5), 3, 3, dark ? tone(SHOE, -0.2) : SHOE); return; }
      if (jump) { const ky = hipY + 4; poly(b, [[hx0 - 1.8, hipY], [hx0 + 1.8, hipY], [X(side * 1.6 + 2) + 1.6, ky], [X(side * 1.6 + 2) - 1.6, ky]], col); poly(b, [[X(side * 1.6 + 2) - 1.6, ky], [X(side * 1.6 + 2) + 1.6, ky], [X(side * 1.6 - 0.5) + 1.6, ky + 5], [X(side * 1.6 - 0.5) - 1.6, ky + 5]], col); rect(b, Math.round(X(side * 1.6 - 0.5) - 1.5), Math.round(ky + 5), 3, 2, SHOE); return; }
      const fx = X(side * 1.2 + sw), kx = X(side * 1.4 + sw * 0.5 + lx * 0.15), ky = hipY + 5.5;
      poly(b, [[hx0 - 1.9, hipY], [hx0 + 1.9, hipY], [kx + 1.7, ky], [kx - 1.7, ky]], col);
      poly(b, [[kx - 1.7, ky], [kx + 1.7, ky], [fx + 1.5, 29.5], [fx - 1.5, 29.5]], col);
      const sx0 = Math.round(Math.min(fx - 1.5, fx + f * 3)), sw2 = 4; rect(b, sx0, 29, sw2, 2, dark ? tone(SHOE, -0.2) : SHOE); rect(b, sx0, 31, sw2, 1, tone(SHOE, -0.35)); };
    leg(-1, -legA, true); leg(1, legA, false);
    // ---- 身子：衬衫 + 背带裤 ----
    ell(b, X(lx * 0.5), (shY + hipY) / 2 + 0.5, 5.2, (hipY - shY) / 2 + 1.2, SH);
    poly(b, [[X(-4.6 + lx * 0.3), hipY - 4.5], [X(4.6 + lx * 0.3), hipY - 4.5], [X(4.8), hipY + 1.5], [X(-4.8), hipY + 1.5]], OV); // 裤腰到胯
    rect(b, Math.round(X(lx * 0.4) - 2), Math.round(hipY - 8), 4, 4, OV); // 胸前的兜
    for (const s of [-1, 1]) poly(b, [[X(s * 2.4 + lx * 0.4) - 0.6, shY + 0.5], [X(s * 2.4 + lx * 0.4) + 0.6, shY + 0.5], [X(s * 1.7 + lx * 0.4) + 0.6, hipY - 7.5], [X(s * 1.7 + lx * 0.4) - 0.6, hipY - 7.5]], OV); // 背带
    rect(b, Math.round(X(1.6 + lx * 0.4)), Math.round(hipY - 7.5), 1, 1, '#ffd36a'); // 扣子
    // ---- 后背的刺（从后脑勺一直到腰） ----
    for (let k = 0; k < 6; k++) { const y = shY - 1 + k * 2.1, x = X(-4.6 - (k < 3 ? 0.6 : 0) + lx * 0.4 * (1 - k / 6)); poly(b, [[x, y - 1.4], [X(-7.4 - (k % 2) * 0.8 + lx * 0.3), y + 0.6], [x, y + 1.4]], k % 2 ? C.spine : tone(C.spine, -0.1)); }
    // ---- 头 ----
    const hx = X(0.6 + lx), hy = headY + 6.2;
    spikes(b, X(-0.8 + lx), hy - 0.6, 7.6, 7.2, C.spine, f > 0 ? Math.PI * 0.55 : -Math.PI * 0.95, f > 0 ? Math.PI * 1.95 : Math.PI * 0.45, 11); // 头顶和后脑勺一圈刺尖
    ell(b, X(-0.8 + lx), hy - 0.6, 7.2, 6.8, C.spine); // 刺刺的“头发”
    ell(b, X(1.8 + lx), hy + 1.2, 5.6, 5.4, C.base); // 脸
    ell(b, X(6.2 + lx), hy + 2.8, 2.6, 1.9, C.base); // 小尖嘴
    for (const k of [-1, 0, 1]) { const x = X(2.6 + k * 1.6 + lx); poly(b, [[x - 1, hy - 3.6], [x + 1, hy - 3.6], [x, hy - 2.2]], C.spine); } // 刘海
    ell(b, X(-1.6 + lx), hy - 4.4, 1.6, 1.5, C.base); rect(b, Math.round(X(-1.6 + lx)), Math.round(hy - 4.6), 1, 1, C.inner || '#e8a8a8'); // 耳朵
    // ---- 前面那条胳膊 ----
    drawArm(near, false);
    volume(b); outlineSel(b);
    // ---- 轮廓里的细节：眼睛、鼻子、嘴、腮红 ----
    const ex = X(3.3 + lx), ey = hy + 0.2, eyes = p.eyes || 'open';
    if (eyes === 'closed' || eyes === 'happy' || eyes === 'sleepy') { rect(b, Math.round(ex - 1), Math.round(ey + (eyes === 'happy' ? -0.5 : 0.5)), 3, 1, K); }
    else { rect(b, Math.round(ex - 1), Math.round(ey - 1.5), 3, 4, '#ffffff'); rect(b, Math.round(ex - (f > 0 ? 0 : 1) + (f > 0 ? 0 : 0)), Math.round(ey - 0.5), 2, 3, K); b.set(Math.round(ex + (f > 0 ? 0 : -1)), Math.round(ey - 0.5), '#ffffff'); }
    const fx2 = X(0.2 + lx); rect(b, Math.round(fx2), Math.round(ey), 1, 2, K); // 远处那只眼（侧着看只露一条）
    rect(b, Math.round(X(8.2 + lx) - (f > 0 ? 1 : 0)), Math.round(hy + 2), 2, 2, C.nose || K); // 鼻头
    if (p.mouth === 'open' || p.mouth === 'o' || eat) rect(b, Math.round(X(5.8 + lx)), Math.round(hy + 4), 2, 1, '#8a3a4a'); else rect(b, Math.round(X(5.4 + lx)), Math.round(hy + 4), 2, 1, tone(C.base, -0.45));
    rect(b, Math.round(X(2.6 + lx)), Math.round(hy + 3), 2, 1, p.blush ? '#ff8aa0' : tone(C.inner || '#e8a8a8', 0.2)); // 腮红
    _hcache.set(key, b); if (_hcache.size > 300) _hcache.delete(_hcache.keys().next().value);
    return b;
  }

  // 背影：满头满背都是刺，看不到脸；背带裤在背后交叉；左右两只胳膊对称摆
  function humanBack(b, p, C, t, a, legA, armA, bob, jump, key) {
    const SH = '#f4ece0', OV = '#4f73b8', OV2 = '#3a5690', SHOE = '#5a3a28', SK = C.paw || C.base, hipY = 19 - bob * 0.5, shY = 8 - bob, hy = 6.7 - bob;
    for (const s of [-1, 1]) { const sw = s * armA; poly(b, [[20 + s * 4.2, shY + 1], [20 + s * 6.2, shY + 1], [20 + s * 6.6 + sw * 0.3, shY + 8], [20 + s * 4.8 + sw * 0.3, shY + 8]], SH); ell(b, 20 + s * 5.8 + sw * 0.3, shY + 9, 1.4, 1.3, SK); }
    for (const s of [-1, 1]) { const sw = s * legA, y1 = jump ? hipY + 7 : 29.5; poly(b, [[20 + s * 0.4, hipY], [20 + s * 3.6, hipY], [20 + s * 3.2, y1], [20 + s * 0.8, y1]], s > 0 ? OV : OV2); rect(b, Math.round(20 + s * 2 - 1.8), Math.round(y1 - 0.5 - Math.abs(sw) * 0.3), 4, 2, SHOE); }
    ell(b, 20, (shY + hipY) / 2 + 0.5, 5.4, (hipY - shY) / 2 + 1.2, SH);
    poly(b, [[15.2, hipY - 4.5], [24.8, hipY - 4.5], [25, hipY + 1.5], [15, hipY + 1.5]], OV);
    poly(b, [[16.4, shY + 0.5], [17.6, shY + 0.5], [23.6, hipY - 4.5], [22.4, hipY - 4.5]], OV); poly(b, [[22.4, shY + 0.5], [23.6, shY + 0.5], [17.6, hipY - 4.5], [16.4, hipY - 4.5]], OV); // 背带交叉
    for (let k = 0; k < 7; k++) { const y = shY + k * 1.7; for (const s of [-1, 1]) poly(b, [[20 + s * 1.5, y - 1.2], [20 + s * (4.6 + (k % 2) * 0.8), y + 0.7], [20 + s * 1.5, y + 1.6]], k % 2 ? C.spine : tone(C.spine, -0.1)); } // 背上的刺
    spikes(b, 20, hy - 0.4, 7.4, 7, C.spine, Math.PI * 0.75, Math.PI * 2.25, 13); ell(b, 20, hy - 0.4, 7, 6.8, C.spine);
    for (const s of [-1, 1]) ell(b, 20 + s * 4.6, hy - 4.6, 1.5, 1.4, C.base);
    volume(b); outlineSel(b);
    for (let i = 0; i < 10; i++) b.set(Math.round(16 + (i * 37) % 9), Math.round(hy - 4 + ((i * 53) % 9)), C.tip || C.light);
    _hcache.set(key, b); if (_hcache.size > 300) _hcache.delete(_hcache.keys().next().value);
    return b;
  }
  // 身体各部位共享一次落足、啄食或抚摸的节拍。以整格关键姿势为主，防止轮廓不停闪烁。
  const longStride = new Set(['zebra','antelope','deer','alpaca','camel']);
  const stout = new Set(['hippo','polarbear','brownbear','yak','cow','capybara','pig']);
  const hooves = new Set(['zebra','antelope','deer','alpaca','camel','cow','yak','sheep','pig']);
  const sprinters = new Set(['lion','tiger','snowleopard','fox','arcticfox','fennec']);
  const small = new Set(['rabbit','arctichare','hamster','marmot','chick','frog','hedgehog','porcupine']);
  // 桌面步幅按脚底前进的像素定义。前后脚各有自己的支撑段，身体拱起也不带走踩住的那一脚。
  const chaseKinds=new Set(['cat','dog','fox','fennec','arcticfox','lion','tiger','snowleopard']);
  const minnowKinds=new Set(['hedgehog','porcupine','hamster','marmot']);
  const groundBirds=new Set(['chick','duck','penguin']);
  const shortStride=new Set(['pig','hippo','capybara']);
  function strideSpan(id,run) {
    if(id==='chick')return run?14.8:8.72;
    if(id==='camel')return run?14.85:10.1;
    if(id==='duck')return run?15.6:9.96;
    if(id==='penguin')return run?13.8:9.48;
    if(minnowKinds.has(id))return run?12.8:7.9;
    if(longStride.has(id)&&id!=='camel')return run?20.1:12.4;
    if(shortStride.has(id))return run?13.8:8.6;
    if(bears.has(id))return run?16.21:9.99;
    if(hooves.has(id)&&id!=='camel')return run?16.6:10.23;
    return run?21:11;
  }
  function stridePose(g,id) {
    const run=g.anim==='run', dog=id==='dog', ang=g.cycle*2*Math.PI;
    const weight=Math.cos(ang-(run?.15:1.07)), reach=run?-Math.cos(ang-2.71):0;
    const buoy=run?Math.sin(ang*2-2.31):Math.cos(ang*2+1.36);
    g.pace=strideSpan(id,run);
    g.reach=reach;
    g.by=20.33-(run?1.33:.25)-(run?1.11:.47)*buoy;
    g.brx=(dog?7.8:7.59)+reach*.93;
    g.bry=(dog?4.5:4.3)-.34*reach-(run?.25:0);
    g.hx=16+g.f*(4.25+(run?.65:0)+.9*reach+.25*Math.sin(ang-1.14));
    g.hy=14.1+(run?.77:0)-(run?.68:.44)*buoy+.64*weight;
    g.shoulder=.6*weight+(run?.5*reach:0);
    g.dragEar=run?1.27*Math.sin(ang-.84):.47*Math.sin(ang*2-1.13);
    g.tailBeat=run?1.04*Math.sin(ang-.64):.53*Math.sin(ang-1.39);
  }

  // 打盹醒来从伏低起，日常舒展从坐姿起。前臂伸直后再松肩，最后才收起耳朵。
  function loosen(g,p,sp) {
    if(g.stand&&STAND_IDLE.has(p.species))return standStretch(g,p);
    if(lapGuests.has(p.species))return sitUp(g,p);
    if(shoreGuests.has(p.species))return shoreVisit(g,p);
    const t=p.stretchAt,f=g.f, hare=sp==='rabbit';
    const press=ease((t-.083)/.32)-ease((t-.512)/.345);
    const low=p.fromNap?1-ease(t/.29):0;
    const reach=ease(t/.375)-ease((t-.565)/.362);
    const lift=ease((t-.52)/.252)-ease((t-.782)/.218);
    g.bow={press,low,reach,lift,t};
    if(minnowKinds.has(p.species)||groundBirds.has(p.species))return;
    const curl=hare?.67:1;
    const bow=press*curl,lean=reach*curl;
    g.hx=16+f*(.6+3.1*low+4.93*lean+.74*lift);
    g.hy=12.5+(hare?2:0)+(hare?5.95:6.1)*low+5.47*bow-lift*2.24+(g.inhale||0)*-.22;
    g.hrx=9-.37*lean;g.hry=6.8-.43*low-.24*bow+.21*lift;
    g.bx=16-f*(.4+1.8*low+1.82*lean);
    g.by=22.6+1.6*low-2.67*bow-.54*lift;
    g.brx=6.4+2.6*low+1.21*lean;g.bry=5.6-1.2*low-.71*bow+.45*lift;
    g.wag=1.6;
    g.dragEar=(.14+Math.sin(2*Math.PI*t-.9))*lean*1.35;
    if(!hare&&(low>.44||t>.21&&t<.61))g.ear='relax';
    if(hare){
      g.fold=p.fromNap ? 1-ease((t-.39)/.483) : ease((t-.04)/.43)-ease((t-.51)/.36);
      g.trail=9.18*g.fold;
    }
    g.tailMode=low>.85?'lie':'sit';
    g.pawSpread=3.2-.74*reach-.96*low;
  }

  function gather(g,p,walk) {
    const {f}=g, lift=ease(walk.move);
    if(!g.pace){
      g.cycle=walk.cycle;
      g.anim=walk.run?'run':'walk';
      g.bx=16-f*2.6;
      stridePose(g,p.species);
    }
    const a=1-lift;
    const bend=Math.sin(Math.PI*a);
    g.sitWeight=a;
    g.bx+=2.2*f*a;
    g.by+=(22.6-g.by)*a+1.07*bend;
    g.brx+=(6.4-g.brx)*a+.45*bend;g.bry+=(5.6-g.bry)*a;
    g.hx+=(16+f*.6+g.swayX*.82-g.hx)*a;
    g.hy+=(12.5+g.dip*.82-g.hy)*a+1.12*bend;
    g.hrx=7.2+1.8*a;g.hry=6+.8*a;
    g.reach*=lift;g.shoulder*=lift;
    g.dragEar=g.dragEar*lift+bend*.66;
    g.stand=a<.73;
    g.paws=!g.stand;g.hind=false;
    if(a>.45)g.ear='up';
    if(!g.stand)g.pawSpread=3.2;
    g.tailMode=g.stand?'walk':'sit';
  }

  // 站姿起步、收步都以原来的四个落点为准。停住后让最后离地的脚落下，头颈比肩胯晚半拍。
  function fieldStride(g,p) {
    const id=p.species,cat=bigCats.has(id),bear=bears.has(id),f=g.f;
    const w=p.deskTravel,moving=g.walk;
    if(!moving&&!w)return;
    const run=moving?g.anim==='run':w.run;
    const move=ease(w?.move??1),swing=Math.sin(Math.PI*move);
    const tall=g.long,heavy=g.heavy,patter=shortStride.has(id);
    const ext=tall?2:heavy||id==='sheep'?1:0;
    const cycle=moving?g.cycle:w.cycle;
    const a=cycle*Math.PI*2;
    const em=heavy?.35:tall?.35:0;
    const restX=7.8+em+(id==='capybara'?.58:0),restY=4.6+(heavy?.2:tall?-.65:0);
    const idle=21.2-ext-.35*g.inhale;
    const neck=14.4-ext+(id==='capybara'?1.15:id==='pig'?.55:0)+g.dip-(g.inhale===1?.6:0);
    const lag=Math.sin(a*2-.93),lean=Math.sin(a-.324);
    g.cycle=cycle;
    if(cat){
      if(!g.pace){
        g.anim=run?'run':'walk';
        stridePose(g,id);
      }
      g.dragEar=g.dragEar*move+swing*.66;
      g.tailBeat*=move;
    }else{
      // 长腿角色小跑时对角支撑。短腿更快换脚，熊和河马的背线起伏压低。
      const lift=run?(tall?1.45:bear?.84:patter?.67:.93):(tall?.56:heavy?.33:.41);
      const rise=lift*(.64+.92*Math.cos(2*a+1.49));
      const roll=(run?.84:.44)*lean;
      g.by=21.2-ext-rise;
      g.brx=restX+(run?.38:.126)*lag;
      g.bry=restY-(run?.263:.15)*lag;
      g.hx=16+f*(4+(tall?.6:0)+(run?.71:.11)+roll*.807);
      g.hy=neck-(run?.54:.05)+roll*.516-lift*(tall?.73:.56)*Math.cos(2*a+.694);
      g.shoulder=roll*(tall?.41:.25);
    }
    const still=1-move;
    g.by+=(idle-g.by)*still+swing*(tall?.57:bear?.86:.65);
    g.brx+=(restX-g.brx)*still;
    g.bry+=(restY-g.bry)*still+.235*swing;
    g.hx+=(16+f*(4+(tall?.6:0))-g.hx)*still+f*(moving?-.423:.595)*swing;
    g.hy+=(neck-g.hy)*still+swing*(moving?.5:.96);
    g.shoulder*=move;
    g.roll=Math.sin(a)*move;
    if(!moving&&g.ear==='up'&&run&&move>.59)g.ear='back';
    g.track={run,move,span:strideSpan(id,run),stretch:g.brx-restX,tall,bear,cat,patter};
  }

  // 支撑时脚底与地面的相对速度为零。腾空后用三次曲线把脚带到下一次触地位置。
  function fieldFoot(g,near,front) {
    const {run,move,span,tall,bear,cat,patter}=g.track;
    const bound=cat&&run;
    const phase=bound?(front?.014:.49)+(near?0:.123):
      (front?(run?.5:.239):0)+(near?0:.5)+(run&&bear&&front?.057:0);
    const t=(g.cycle+1-phase)%1;
    const contact=bound?.277:run?(tall?.338:bear?.462:.418):bear?.654:.613;
    const u=Math.max(0,(t-contact)/(1-contact));
    const clear=Math.sin(Math.PI*u);
    const fold=bound?clear*(front?.71:-.862):0;
    const dx=((contact*.5-t+u*u*(3-2*u))*span+fold)*move;
    const lift=clear*(1+(run?.18:.11)*Math.cos(Math.PI*u))*move;
    const h=run?(cat?3.5:tall?3.17:patter?1.87:2.37):(tall?2.3:bear?1.43:patter?1.12:1.77);
    return {dx,lift:lift*h};
  }

  function trackLeg(g,near,front) {
    const run=g.anim==='run', f=g.f;
    const phase=run?(front?.014:.49)+(near?0:.123):(front?.233:0)+(near?0:.5);
    const t=(g.cycle+1-phase)%1, stance=run?.277:.598;
    const a=Math.max(0,(t-stance)/(1-stance)), fly=Math.sin(Math.PI*a);
    // 踩地时相对身体等速退步，离地时脚跟领起、趾尖最后翻出。
    const fold=run?fly*(front?.73:-.86):0;
    const step=(stance*.5-t)*g.pace+g.pace*a*a*(3-2*a)+fold;
    const anchor=(front?5.77:-5.21)+(near?-1.14:1.29);
    const x=16+f*(-2.6+anchor+step+(front?.43:-.19));
    const y=(near?28.34:27.33)-fly*(run?3.38:2.29)*(1+(run?.24:.12)*Math.cos(Math.PI*a));
    if(g.sitWeight){
      const t=ease(g.sitWeight/.8), aim=16+f*(front?near?2.41:5.24:near?-5.67:-3.39);
      return {x:x+(aim-x)*t,y:y+(28-y)*t,fly:fly*(1-t)};
    }
    return {x,y,fly};
  }
  function jointLine(b,x0,y0,x1,y1,r0,r1,c) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))/1.23));
    for(let i=0;i<=n;i++){
      const a=i/n,r=r0+(r1-r0)*a;
      ell(b,x0+a*(x1-x0),y0+a*(y1-y0),r,r,c);
    }
  }
  function boundLegs(b,C,g,near) {
    const {by,bx,f,reach,shoulder}=g,run=g.anim==='run';
    const fur=near?C.base:tint(C.base,.44,0), dark=tint(fur,.38,0);
    const pad=C.socks||C.paw||C.base,sole=near?pad:tint(pad,.48,0);
    for(let end=0;end<2;end++) {
      const front=end===1,d=front?1:-1,{x,y,fly}=trackLeg(g,near,front);
      const u=bx+f*(d*((front?4.48:4.16)+reach*1.16)+(near?-.78:.88));
      const v=by+.57+shoulder*d;
      const elbowX=u+(x-u)*.44-f*d*(1.09+fly*(run?.91:.63));
      const elbowY=Math.max(v+1,v+(y-v)*.46);
      const wristX=elbowX+(x-elbowX)*.63-f*(front?.04+fly:.66);
      const wristY=Math.max(v+1.23,y-1.61-fly*.51);
      const backX=x-f*(.64-fly*.43);
      ell(b,u,v,front?2.19:2.61,front?2.46:2.89,fur);
      jointLine(b,u,v,elbowX,elbowY,front?1.93:2.41,front?1.64:1.81,fur);
      jointLine(b,elbowX,elbowY,wristX,wristY,1.64,1.35,fur);
      jointLine(b,wristX,wristY,backX,y-.67,1.42,1.21,C.socks?sole:fur);
      ell(b,x,y-.43,2.08-.27*fly,1.28+.15*fly,sole);
      if(near)ell(b,x+.6*f,y-.8,1.39,.67,tint(sole,.22,1),true);
      if(b.fine){
        const q=b.fine,light=tint(sole,.36,1);
        if(near){
          stitch(q,u-f*1.94,v+.47,elbowX-f*1.33,elbowY-.25,tint(fur,.28,1),fur);
          stitch(q,u+f*1.87,v+1,elbowX+f*1.51,elbowY+.14,dark,fur);
          q.setOn(2*x+f,2*y-2,light);
        }
        q.setOn(2*x-f*1.32,2*y,dark);
        q.setOn(2*x+f*1.13,2*y,tint(sole,.26,0));
      }
    }
  }

  const nosePets=new Set([...minnowKinds,'rabbit','arctichare']);
  const airPets=new Set(['parrot','seagull','albatross','bat']);
  const greetPaws=new Set(['cat','dog','fox','fennec','arcticfox']);
  // 小龙、猴、海獭和狐獴都坐着迎客，重心、手掌和眼睛的停留位置各自独立。
  const lapGuests=new Set(['dragon','monkey','otter','meerkat']);
  function sitUp(g,p){
    const f=g.f,id=p.species,wake=g.anim==='stretch',q=p.greeting;
    const t=wake?p.stretchAt:q.t,y=wake?0:Math.min(1,Math.max(-1,(q.high-14)/8));
    const low=wake&&p.fromNap?1-ease(t/.371):0;
    const gather=ease(t/.172)-ease((t-.161)/.201);
    const arm=ease((t-.116)/.228)-ease((t-.58)/.284);
    const lift=ease((t-.144)/.257)-ease((t-.512)/.387);
    const reach=ease((t-.214)/.227)-ease((t-.531)/.266);
    const trail=ease((t-.237)/.281)-ease((t-.617)/.383);
    const sway=reach*Math.sin((t-.278)*24);
    if(wake){
      g.hx=16+f*(.6+2.93*low);
      g.hy=12.5+5.96*low;
      g.bx=16-f*(.4+1.223*low);
      g.by=22.6+1.397*low;
      g.brx=6.4+1.48*low;g.bry=5.6-1.16*low;
      g.tailMode=low>.7?'lie':'sit';g.wag=1.6;
      g.pawSpread=3.2;g.rest=true;g.inhale=0;
    }
    g.hx+=f*(.57*lift-.712*gather);
    g.hy+=gather*.86-lift*.72-reach*y*1.17;
    g.by+=.46*gather-.428*lift;
    g.bx-=f*.367*arm;
    g.listen=t<.17?f:t>.535&&t<.724?-f:0;
    if(id==='dragon'){
      // 收翅蓄力。膜尖跟着后掠，小爪只从地面松开一点。
      g.mantle={open:lift+.171*sway,fold:gather+.76*low,trail};
      g.pawY-=2.27*arm;
      g.pawSpread+=arm*.792;
      g.hx+=f*.54*reach;g.hy-=reach*.37;
    }else if(id==='monkey'){
      // 朝鼻尖比个小小的招呼，手腕回弯两次，另一只手留在膝盖前。
      g.hx-=f*(lift+reach*.47);
      g.risePalm={side:f,move:arm,reach,sway,tilt:y};
    }else if(id==='otter'){
      // 两爪先靠在颏下合拢，再分开搓两下。低头时鼻子先于肩膀靠近。
      g.hx+=f*(1.2*arm+.32*sway);
      g.hy+=1.688*reach+.475*sway;
      g.by+=.693*trail;
      g.rubHands={side:f,move:arm,reach,sway};
    }else{
      // 狐獴站高一点，收拢前爪。身子保持在后脚上，不让脚底随颈部漂移。
      g.hx+=f*(1.89*reach+.29*sway);
      g.hy-=3.44*lift+.324*trail;
      g.bx+=f*.636*trail;
      g.by-=1.73*lift;g.bry+=1.733*lift;g.brx-=.512*lift;
      g.sentry={lift,trail};
    }
  }
  // 一次接近只有一次回应。共用观察、试探和恢复的时间，具体动作由各自的器官完成。
  const shoreGuests=new Set(['camel','seal','shark','gardeneel','crab','frog','turtle','octopus']);
  function shoreVisit(g,p){
    const wake=g.anim==='stretch',q=p.greeting;
    const t=wake?p.stretchAt:q.t;
    const low=wake&&p.fromNap?1-ease(t/.411):0;
    const brace=ease(t/.146)-ease((t-.12)/.21);
    const lift=ease((t-.113)/.267)-ease((t-.563)/.31);
    const reach=ease((t-.226)/.218)-ease((t-.573)/.3);
    const settle=ease((t-.25)/.242)-ease((t-.592)/.408);
    const ripple=Math.sin((t-.27)*22.3)*reach;
    const aim=wake?.45:Math.min(1,Math.max(-1,(q.high-14)/8));
    g.visit={t,wake,low,brace,lift,reach,settle,ripple,aim};
    g.listen=t<.18?g.f:t>.486&&t<.689?-g.f:0;
  }
  function greets(id) {return greetPaws.has(id)?1:nosePets.has(id)||groundBirds.has(id)||airPets.has(id)?2:STAND_IDLE.has(id)?3:lapGuests.has(id)?4:shoreGuests.has(id)?5:0;}
  function ease(t) { t=Math.max(0,Math.min(1,t));return t*t*(3-2*t); }
  // 坐稳、偏头、试着碰一下，再把爪子收回胸前。用角色时间，暂停绘制时不另设时钟。
  // 站立的伙伴。四只脚各有固定的支点，移重探头时支点不跟着身子平移。
  const bigCats=new Set(['lion','tiger','snowleopard']);
  const bears=new Set(['brownbear','polarbear']);
  function standReaction(g,p){
    const q=p.greeting,id=p.species,f=g.f,cat=bigCats.has(id),bear=bears.has(id);
    const t=q.t,nose=id==='pig'||id==='capybara',long=g.long;
    const lift=ease((t-.124)/.187)-ease((t-.591)/.279);
    const reach=ease((t-.192)/.253)-ease((t-.504)/.262);
    const brace=ease(t/.127)-ease((t-.205)/.181);
    const hold=ease(t/.343)-ease((t-.592)/.36);
    const follow=ease((t-.118)/.277)-ease((t-.707)/.293);
    const breathe=reach*Math.sin((t-.269)*Math.PI*(nose?11:6.39));
    const height=Math.min(1,Math.max(-1,(q.high-15.5)/8));
    g.listen=t<.198?f:t>.44&&t<.61?-f:0;
    g.sway=(g.sway||0)+follow*.85;
    if(cat||bear){
      // 猫科先沉肩、试拍。熊向后坐，先露掌再伸出，回收时腕低于掌。
      const cant=bear?1.13:.81;
      g.padShift=-cant*hold-.32*brace;g.bx+=f*g.padShift;
      g.by+=brace*.56+(bear?.37:-.26)*reach;
      g.hx+=f*((bear?-.61:.75)*hold-.77*brace+.28*follow);
      g.hy+=brace*.91-hold*(bear?1.71:.86)-.68*reach*height;
      g.curious={reach,lift,bear,cat,tilt:height};
    }else{
      // 长颈的鹿会把头伸出去。短吻的猪会闻两次，耳尖随后才放松。
      const rise=long?1.56:nose?.96:1.13;
      g.padShift=hold*.38-brace*.36;g.bx+=f*g.padShift;
      g.by+=hold*.34;
      g.hx+=f*((long?1.16:nose?1.84:1.36)*hold-.44*brace+.41*breathe);
      g.hy+=rise*reach+breathe*.57-brace*.87-follow*height*(long?2.71:1.93);
      if(long)g.hry+=.18*reach;
    }
  }
  function standStretch(g,p){
    const t=p.stretchAt,f=g.f,tall=g.long;
    const low=p.fromNap?1-ease(t/.342):0;
    const lift=ease((t-.43)/.292)-ease((t-.721)/.279);
    const reach=ease((t-.083)/.304)-ease((t-.546)/.37);
    const bend=reach*(tall?.654:g.heavy?.806:1);
    g.hx+=(16+f*3.6-g.hx)*low+1.29*bend*f;
    g.hy+=(18.41-g.hy)*low+(tall?2.915:3.737)*bend-1.94*lift;
    g.by+=(24.1-g.by)*low-bend*.74-lift*.48;
    g.brx+=(9-g.brx)*low+.572*bend;
    g.bry+=(4.42-g.bry)*low-.29*bend;
    g.bx+=(16-f*2.2-g.bx)*low-.421*bend*f;
    g.sway=1.313*bend-.576*lift;
    g.listen=t<.237?-f:t>.424&&t<.66?f:0;
    g.standStretch={low,bend,lift};
  }
  function hello(g,p) {
    if(g.stand&&STAND_IDLE.has(p.species))return standReaction(g,p);
    if(lapGuests.has(p.species))return sitUp(g,p);
    if(shoreGuests.has(p.species))return shoreVisit(g,p);
    const q=p.greeting,{side,t}=q;
    const lean=ease(t/.24)-ease((t-.53)/.42);
    const spring=ease((t-.16)/.22)-ease((t-.46)/.31);
    const rest=ease((t-.02)/.17)-ease((t-.19)/.21);
    g.hx+=side*(lean*.81-rest*.54);
    g.hy+=.75*rest+lean*.68-spring*.27;
    g.listen=t<.15?side:t>.66&&t<.81?-side:0;
    g.by+=rest*.35;
    if(greetPaws.has(p.species)) {
      // 先让出肩膀和腮边的空隙，伸爪时身体的支撑留在另一侧。
      g.hx-=side*spring*1.59;g.hy-=spring*.42;
      g.bx-=side*lean*.63;
      const lift=ease((t-.09)/.19)-ease((t-.63)/.25);
      const x=g.bx-.5+side*g.pawSpread;
      const target=16+side*q.x;
      g.hello={side,amount:lift,x:x+(target-x)*spring+side*(lift-spring)*.91,
        y:27-lift*4.54+(Math.max(18.46,q.y)-22.46)*spring};
    }else {
      const sniff=lean*(.5+.5*Math.sin((t-.26)*Math.PI*6.67));
      g.sniff=sniff;
      g.swayX+=lean*side*.91+sniff*side*.68;
      g.dip+=rest*.72-sniff*1.08+lean*.29;
      if(p.species==='rabbit'||p.species==='arctichare'){
        g.hx+=sniff*side*.57;
        g.hy-=sniff*.98;
        g.pawL=side<0?lean*1.41:0;g.pawR=side>0?lean*1.41:0;
      }
    }
  }

  // 与普通脚掌在同一个外轮廓流程中绘制，掌肉和三个小趾只在翻掌时出现。
  function wave(b,C,g,x,y,side,amount) {
    const sx=g.bx+side*(g.brx-1.67), sy=21.06;
    const elbow=sx+(x-sx)*.48+side*.87, ey=sy+(y-sy)*.31+amount*1.87;
    const fur=C.socks||C.paw||C.light,edge=edgeTone(C.base);
    const lip=tint(C.base,.41,0);
    jointLine(b,sx,sy,elbow,ey,2.56,2.61,edge);
    jointLine(b,elbow,ey,x,y,2.55,2.63,edge);
    jointLine(b,sx,sy,elbow,ey,2.17,2.06,lip);
    jointLine(b,elbow,ey,x,y,2.02,2.31,lip);
    ell(b,sx-side*.95,sy-.11,2.29,2.17,C.base);
    jointLine(b,sx,sy-.23,elbow,ey-.36,1.88,1.64,C.base);
    jointLine(b,elbow,ey-.36,x,y,1.64,1.73,C.base);
    ell(b,x,y,2.96,2.94,edge);
    ell(b,x,y,2.54,2.42,tint(fur,.46,0));
    ell(b,x,y-.16,2.14,2.02,fur);
    if(b.fine){
      stitch(b.fine,sx+.36*side,sy-.51,elbow+.12*side,ey-.94,tint(C.base,.28,1),C.base);
      stitch(b.fine,elbow+.01*side,ey+1.15,x-.63*side,y+.73,tint(C.base,.15,0),C.base);
    }
    if(amount>.52){
      ell(b,x,y+.48,1.16,.87,'#d98179');
      if(b.fine) {
        const q=b.fine;
        ell(q,2*x,2*y+.66,2.26,1.56,'#ed9d90');
        for(let i=-1;i<=1;i++)ell(q,2*x+i*2.21,2*y-2.46+Math.abs(i)*.77,1,.95,'#d67d73');
        q.setOn(2*x-.9,2*y,'#ffd2b3');
      }
    }
  }
  function motion(g, p, drinking) {
    const {anim, t, f} = g, id=p.species;
    const rest = anim==='idle'||anim==='sit'||anim==='look_up'||g.lie;
    const moving = anim==='walk'||anim==='run', fast=anim==='run';
    const heavy=stout.has(id), light=small.has(id), tall=longStride.has(id);
    g.walk = moving;
    g.long = tall;
    g.heavy = heavy;
    g.hoof = hooves.has(id);
    const rate = fast ? 3 : 1.7;
    g.cycle = moving ? (p.stepCycle ?? t*rate) % 1 : 0;
    g.step = Math.floor(g.cycle*8);
    g.roll = moving ? Math.sin(g.cycle*Math.PI*2) : 0;
    g.drinking = drinking;
    // 一口有低头、咽下、抬头，鸟与小动物的节拍短一点。
    const n = t*(light ? 2.65 : heavy||tall ? 1.22 : 1.9) % 1;
    g.bite = anim==='eat' ? n<.23 ? 0 : n<.32 ? 1 : n<.62 ? 2 : n<.8 ? 1 : 0 : 0;
    g.wash = anim==='groom' ? p.thinking ? 1 : [0,1,2,3,3,2,1,1,2,3,2,1][Math.floor(t*12)%12] : 0;
    g.rub = p.stroke ? Math.round(p.stroke * (p.strokeDir||f)) : 0;
    g.press = g.keys ? (g.keys.down ? (p.keyAge<24 ? 0 : 1) : g.keys.rebound ? -1 : 0) : 0;
    const attentive=rest&&!g.lie&&!g.rub;
    g.swayX = g.rub || (g.keys&&g.press>0&&!p.steady ? g.keys.side : attentive&&p.headX||0);
    g.dip = g.keys ? g.press*(p.steady?.38:1) : g.rub ? (p.strokeHead ? -1 : 1) : attentive&&p.headY||0;
    g.fan = anim==='knead'&&!g.keys ? Math.round(1.6*Math.sin(t*7.8))
      : anim==='dance' ? Math.round(2.6*Math.sin(t*9)) : g.wash;
    g.rest = rest;
    const phase = t*(heavy?1.52:light?2.92:2.16)*(anim==='sleep'?.74:1);
    g.inhale = rest ? Math.round((Math.sin(phase)+1))*.5 : 0;
    // 一个耳朵先折，另一个留着辨认方向；摸头时顺着手指折过去。
    const flick = (t+(f<0?.7:0))%6.8;
    g.listen = g.rub || (!g.lie && rest && (flick>.41&&flick<.62 ? f : flick>4.8&&flick<5.02 ? -f : 0));
    if(g.stand) {
      const gallop=fast&&sprinters.has(id);
      g.gallop=gallop;
      const rise=moving ? (g.step%4===1 || g.step%4===2 ? 1 : 0) : 0;

      const extension=tall ? 2 : heavy || id==='sheep' ? 1 : 0;
      g.by=21.2-extension-rise*(fast?1.25:.5)-g.inhale*.35;
      if (heavy) { g.brx+=.35; g.bry+=.2; }
      if(id==='capybara') { g.hrx+=.35;g.hry+=.7;g.hy+=1.15;g.brx+=.58; }
      if(id==='pig') { g.hrx+=.4;g.hy+=.55; }
      if (tall) {
        g.bry-=.65; g.brx+=.35;
        g.hx+=f*.6;
      }
      if (gallop && g.step%4<2) g.brx+=.42;
      g.hy -= extension + (fast ? 1 : 0) + rise*.72;
      if(moving&&!PP.G?.isle&&chaseKinds.has(id))stridePose(g,id);
      g.hy += g.dip - (rest && g.inhale===1 ? .6 : 0);
      if (g.wash) {
        g.hx-=f*(2+.8*g.wash);
        g.hy+=2+g.wash;
        g.ear='back';
      }
      if (anim==='eat') {
        g.hx=16+f*(id==='lion'?4:5.5+.5*g.bite);
        g.hy=17.8+(heavy ? .8 : 1.4)+1.2*g.bite;
        g.hry-=.35;
      }
    } else {
      if (rest) {
        g.hy -= g.inhale*(g.lie?.7:.85);
        g.by -= g.inhale*.38;
        g.bry += g.inhale*.38;
      } else if (anim==='eat') {
        g.hy=17.4+g.bite*1.4; g.hx+=f*(.7+.4*g.bite);
        g.by+=.5;g.bry-=.45;
      } else if (anim==='groom') {
        g.hy+=g.wash<2 ? 1 : 0;
        g.hx-=f*(g.wash===3 ? .9 : .45);
      } else if (moving) {
        g.pawL=Math.max(0,Math.round(g.roll*(fast?3:2)));
        g.pawR=Math.max(0,Math.round(-g.roll*(fast?3:2)));
      }
      g.hy+=g.dip*.82;
    }
    g.hx+=g.swayX*.82;
  }

  // 桌面版的原画色。暖毛用陶土和蜜糖，软羽留米白，冷色只落在翼尖和鳞面。
  // 这张表只覆盖预设里大面积铺开的颜色，不改变玩家染色、瞳孔、眼白或共享材质。
  const animalPaint={
    'cat/orange':    {base:'#d79967',dark:'#99553a',light:'#f2d5ac',paw:'#ecb988',nose:'#c77970'},
    'dog/red':       {base:'#c58754',dark:'#925837',light:'#f5e5cd',inner:'#d9977b',brows:'#fae2ba'},
    'rabbit/white':  {base:'#e7e1da',dark:'#b7a9ae',light:'#f4ede3',inner:'#e6aaa8'},
    'hamster/gold':  {base:'#d7a069',dark:'#976145',light:'#f7dfbd'},
    'fox/red':       {base:'#ca7451',dark:'#874032',light:'#f4e6ce',inner:'#dfa282'},
    'penguin/classic':{base:'#354354',dark:'#24263b',light:'#ebe8de',nose:'#e1a34f'},
    'dragon/mint':   {base:'#77bda1',dark:'#3c7d71',light:'#eed29b',inner:'#d7995e'},
    'frog/green':    {base:'#8bad72',dark:'#496e4c',light:'#dae7b6',paw:'#68915b'},
    'chick/yellow':  {base:'#edc782',dark:'#c28a4a',light:'#f4dfb2',nose:'#cf7d3b'},
    'duck/yellow':   {base:'#e9c075',dark:'#bd8951',light:'#f2dfb4'},
    'pig/pink':      {base:'#e4a7a3',dark:'#b97475',light:'#f1d0bb',inner:'#be6b6e'},
    'crab/red':      {base:'#cc7056',dark:'#8c4342',light:'#eda179'},
    'octopus/pink':  {base:'#d68594',dark:'#995065',light:'#efbdba'},
    'octopus/orange':{base:'#db9263',dark:'#a35d4d',light:'#f1ccac'},
    'lion/male':     {base:'#d0a269',dark:'#653636',mane:'#92543f',mane2:'#b7754c'},
    'tiger/bengal':  {base:'#da9160',dark:'#573a39',light:'#f0dcc7'},
    'deer/fawn':     {base:'#be8056',dark:'#814b34',light:'#eed7b2'},
    'parrot/macaw':  {base:'#c9584d',crest:'#c9584d',light:'#e8be6e',tail2:'#d29b5b',dark:'#496789',tail:'#455783'},
    'shark/reef':    {base:'#7c96a6',dark:'#485f77',light:'#dfdfd8'},
  };
  const desktopCoats=new WeakMap();
  function desktopPaint(p) {
    const C=p.pal;
    if(desktopCoats.has(C))return desktopCoats.get(C);
    const stock=PAL[p.species]||{};
    const id=stock[p.coatKey]===C?p.coatKey:Object.keys(stock).find(k=>stock[k]===C);
    if(!id)return C;
    const paint={...C,...animalPaint[p.species+'/'+id]};
    for(const [key,col] of Object.entries(paint)) {
      if(typeof col!=='string'||!/^#[0-9a-f]{6}$/i.test(col)||key==='pupil'||key==='eyeWhite')continue;
      const v=parseInt(col.slice(1),16),rgb=[v>>16,(v>>8)&255,v&255];
      const l=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2], c=Math.max(...rgb)-Math.min(...rgb);
      const bright=key==='light'||key==='tip'||key==='rim', main=key==='base'||key==='wool';
      // 白毛保留暖的背光面与冷的阴面。深色本来就柔和，留住轮廓与花纹的反差。
      const ceiling=bright?234:main?220:228, lower=Math.max(0,l-ceiling)*.93;
      const range=main?96:bright?82:116;
      const wash=c>range?(c-range)/c:0;
      if(!lower&&!wash)continue;
      const hue=rgb[0]>=rgb[2]?[8,0,-5]:[-6,0,6];
      paint[key]='#'+rgb.map((u,i)=>{
        const n=u+(l+hue[i]-u)*wash-lower+hue[i]*lower*.02;
        return Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,'0');
      }).join('');
    }
    desktopCoats.set(C,paint);
    desktopCoats.set(paint,paint);
    return paint;
  }

  // 连打的升温只有十二档，毛色按档转换后复用。每档有上限，自定义配色不会无限堆积。
  const warmSteps=[];
  function warmCoat(pixels,level){
    const cache=warmSteps[level]||(warmSteps[level]=new Map());
    const k=level/12*.35;
    for(let i=0;i<pixels.length;i++){
      const v=pixels[i];
      if(!v||v===OUT||v===WHITE||v===PUPIL||v===GLINT||v==='#2a2026')continue;
      let c=cache.get(v);
      if(!c){
        const n=parseInt(v.slice(1),16);
        const r=Math.round((n>>16)*(1-k)+255*k),g=Math.round(((n>>8)&255)*(1-k)+80*k),b=Math.round((n&255)*(1-k)+70*k);
        c='#'+((r<<16)|(g<<8)|b).toString(16).padStart(6,'0');
        if(cache.size>=1024)cache.clear();
        cache.set(v,c);
      }
      pixels[i]=c;
    }
  }

  function drawPet(p) {
    // 调色器只提供三种颜色。龟壳、鬃毛、羽尖等保留物种结构，不改 3D 共用的原调色板。
    const coat = pixelCoats.get(p.pal);
    if (coat) p = { ...p, pal: coat };
    // 笑眼、耳朵和尾巴跟着手势一起变化，不改写行为系统的原始状态。
    const responding = p.petting > 0 && !p.portrait && !p.back && !/sleep|held|fall/.test(p.anim) && !['dizzy','angry','sad'].includes(p.eyes);
    if (responding) {
      p = { ...p, eyes: p.petting > .23 ? 'happy' : 'sleepy', mouth: 'smile', blush: true,
        ears: p.petting > .38 ? 'relax' : 'up', wag: 7.5 };
    }
    // 浮岛里：刺猬站起来，像个小人儿（头像、图标还是原来的样子）
    if (!p.folioPortrait && HUMAN.has(p.species) && !p.portrait && !p.transform && !p.custom && PP.G && PP.G.isle) return drawHumanHedgehog(p);
    // 四条腿的动物走侧身模型（头像 / 图标仍用正脸）
    // 做好了 3D 体素版的动物（刺猬…）：直接用 3D（头像 / 图标也用它的正脸）。出错就退回 2D
    if (!p.folioPortrait && PP.VOX && PP.VOX.has(p.species) && !p.custom && !p.transform) { try { return PP.VOX.drawPet(p); } catch (e) { PP.oops && PP.oops(e, 'vox'); } }
    if (!p.folioPortrait && !p.portrait && PP.QUAD && PP.QUAD.draw && PP.QUAD.has(p.species)) return PP.QUAD.draw(p);
    if (!coat&&!p.custom&&(!PP.G?.isle||p.folioPortrait)) p={...p,pal:desktopPaint(p)};
    let keyboard = false;
    const drinking = p.anim === 'drink';
    if (p.rolling && p.species==='hedgehog') p={...p,anim:'curl'};
    else if (p.anim === 'type' || p.anim === 'roll') { keyboard = p.anim === 'type'; p = Object.assign({}, p, { anim: 'knead' }); }
    else if (p.anim === 'drink') p = Object.assign({}, p, { anim: 'eat', mouth: Math.floor((p.t || 0) * 6) % 2 ? 'tongue' : 'w' });
    else if (p.anim === 'think') p = Object.assign({}, p, { anim: 'groom', thinking: true });
    const X = PP.BEASTS && PP.BEASTS[p.species];
    const C = p.pal, f = p.facing >= 0 ? 1 : -1, sp = (X && X.as) || p.species, t = p.t || 0;
    const anim = p.anim || 'idle';
    // 默认：正面坐姿，大头
    let g = {
      hx: 16 + f * 0.6, hy: 12.5, hrx: 9, hry: 6.8,
      bx: 16 - f * 0.4, by: 22.6, brx: 6.4, bry: 5.6,
      pawY: 27, pawL: 0, pawR: 0, pawSpread: 3.2, paws: true, hind: false,
      ear: p.ears || 'up', wag: p.wag != null ? p.wag : 1.6, lie: false, tailMode: 'sit',
    };
    switch (anim) {
      case 'walk': {
        const s = Math.floor(t * 7) % 4;
        g.pawL = s === 1 ? 1 : 0; g.pawR = s === 3 ? 1 : 0;
        g.hy += s % 2 ? 0.6 : 0; g.by += s % 2 ? 0.3 : 0; g.hx += f * 0.8; g.bx -= f * 0.4;
        g.wag = Math.max(g.wag, 3.5); g.tailMode = 'walk';
        break;
      }
      case 'run': {
        const s = Math.floor(t * 12) % 4;
        g.pawL = s < 2 ? 2 : 0; g.pawR = s >= 2 ? 2 : 0;
        g.hx += f * 2; g.hy += 1.5 + (s % 2) * 0.5; g.bx -= f * 1; g.brx += 1; g.bry -= 0.6; g.by += 0.6;
        if (g.ear === 'up') g.ear = 'back'; g.wag = 9; g.tailMode = 'walk';
        break;
      }
      case 'lie': case 'sleep': {
        g.lie = true;
        g.hx = 16 + f * 3.6; g.hy = 18.6; g.hry = 6.4;
        g.bx = 16 - f * 2.2; g.by = 24.2; g.brx = 9; g.bry = 4.4;
        g.paws = anim === 'lie'; g.pawY = 27; g.pawSpread = 2;
        if (anim === 'sleep' && g.ear === 'up') g.ear = 'relax';
        g.wag = anim === 'sleep' ? 0.3 : 1.2; g.tailMode = 'lie';
        break;
      }
      case 'eat': {
        const bob = Math.sin(t * 11) > 0 ? 1 : 0;
        g.hy = 16 + bob; g.hx = 16 + f * 2.4; g.by += 0.4;
        break;
      }
      case 'knead': {
        if (keyboard) {
          g.keys = keyPose(p);
          g.paws = false;
          g.hy += .6;
        } else {
          const s = Math.floor(t * 5) % 2;
          g.pawL = s ? 2 : 0; g.pawR = s ? 0 : 2; g.hy += 0.5;
        }
        break;
      }
      case 'jump':
        g.bry += 0.8; g.by -= 0.6; g.hy -= 0.8; g.pawY = 27; g.pawSpread = 2.4; g.ear = 'back';
        g.hind = true; g.tailMode = 'up';
        break;
      case 'fall':
        g.brx += 0.6; g.pawY = 25; g.pawSpread = 6; g.hind = true; g.tailMode = 'up';
        break;
      case 'land':
        g.hy += 2.4; g.by += 1.3; g.brx += 1.6; g.bry -= 1.1; g.pawSpread = 4.2; g.hrx += 0.6;
        break;
      case 'held': {
        // 被拎起来：像麻薯一样被拉长
        const st = p.stretch != null ? p.stretch : 0.5;
        const kick = p.struggle ? Math.floor(t * 10) % 2 : 0;
        g.hx = 16; g.hy = 9.5; g.hrx = 8.6 - st * 0.4;
        g.bx = 16; g.bry = 5.6 + st * 9; g.brx = 6 - st * 1.2; g.by = 13 + g.bry;
        g.pawY = Math.round(g.by + g.bry - 1); g.pawSpread = 2.6;
        g.extra = Math.max(0, Math.ceil(g.by + g.bry + 4 - 32)); // 拉得太长时画布往下加高
        g.pawL = kick ? -1 : 0; g.pawR = kick ? 0 : -1; g.hind = true;
        if (p.struggle) g.ear = 'back'; g.wag = p.struggle ? 9 : 1; g.tailMode = 'hang';
        break;
      }
      case 'poop': {
        const sh = Math.floor(t * 14) % 2;
        g.hy += 1.6; g.hx += sh * 0.5; g.by += 1; g.brx += 1;
        g.tailMode = 'up';
        break;
      }
      case 'crouch': {
        const w = Math.floor(t * 6) % 2;
        g.hy += 3; g.by += 1.2; g.bx += w ? 0.7 : -0.7; g.brx += 0.8; g.bry -= 0.4; g.pawSpread = 4.4;
        g.wag = 11; g.tailMode = 'up';
        break;
      }
      case 'stretch':
        g.hy += 4; g.hx += f * 3; g.bx -= f * 1.6; g.by -= 0.4; g.brx += 1.8; g.bry -= 0.8; g.pawSpread = 5; g.tailMode = 'up';
        break;
      case 'groom': {
        const s = p.thinking ? 0 : Math.floor(t * 4) % 2;
        g.pawL = 3 + s; g.hy += 0.6; g.hx -= f * 0.5;
        break;
      }
      case 'dance': {
        const s = Math.floor(t * 4) % 2;
        g.hx += s ? 1.2 : -1.2; g.hy += Math.floor(t * 8) % 2 ? 0 : 0.6; g.pawL = s * 2; g.pawR = (1 - s) * 2;
        g.wag = 6;
        break;
      }
      case 'look_up':
        g.hy -= 0.8;
        break;
    }
    if (p.squash) { g.by += p.squash; g.hy += p.squash * 1.4; g.brx += p.squash; g.hrx += p.squash * 0.4; }
    // 果冻弹簧：整体以脚底为锚点压扁/拉长，头比身体晃得更多
    const J = p.jelly;
    if (J && anim !== 'held' && !keyboard) {
      const G0 = 29.5, sy = J.sy || 1, sx = J.sx || 1, sk = J.skew || 0;
      const ty = (y) => G0 - (G0 - y) * sy;
      g.hy = ty(g.hy); g.by = ty(g.by); g.hry *= sy; g.bry *= sy; g.hrx *= sx; g.brx *= sx;
      g.hx += sk * 0.9; g.bx += sk * 0.35;
      g.jsy = sy; g.jsx = sx; g.jsk = sk;
    }
    if (J) g.sway = (J.sway || 0) * 0.8;
    const custom = CUSTOM.has(sp) || !!(X && X.custom);
    if (custom && anim === 'held') g.extra = Math.ceil((p.stretch || 0.5) * 9);
    // 桌面上长尾、牛角、鬃毛和翼尖可以越过角色格。浮岛的旧体素接口仍用原尺寸。
    const side = PP.G?.isle&&!p.folioPortrait ? 0 : anim==='held'?6:4;
    const b = new Buf(W, H + (g.extra || 0) + (side && anim === 'held' ? 5 : 0), PAD, side);
    if(p.miniDetail&&side&&!p.portrait&&!p.scene){
      const f=b.fine=new Buf(W*2,(b.h-b.ty)*2,PAD*2,side*2);
      f.res=2;
    }
    if(side&&!p.portrait&&p.species==='fox'&&p.transform==='buried')return pounceFox(b,p,f);
    if (sp === 'rabbit') { g.hy += anim === 'held' ? 3.5 : 2; }
    if (sp === 'capybara') { g.hrx += 0.2; g.hry += 1.6; g.hy += 1.6; g.brx += 1.4; g.bry += 0.4; }
    if (sp === 'pig') { g.hrx += 0.4; g.hy += 0.6; g.brx += 0.8; }
    // 四条腿的动物：走路 / 跑 / （大型动物）站着时，身子横过来、四只小短腿着地；头和脸还是原来的 Q 版大头
    const STAND_WALK = PP.SPR.STAND_WALK, STAND_IDLE = PP.SPR.STAND_IDLE;
    if (!p.portrait && !custom && STAND_WALK.has(p.species) && (anim === 'walk' || anim === 'run' || ((anim === 'idle'||anim === 'look_up'||anim === 'eat'||(anim==='stretch'&&side&&p.stretchAt!=null)||(anim==='groom'&&hooves.has(p.species))) && STAND_IDLE.has(p.species)))) {
      const run=anim==='run';
      g.stand=true;
      g.bx=16-f*2.6; g.brx=run?8.2:7.8; g.bry=run?4.2:4.6;
      g.hrx=7.2; g.hry=6; g.hx=16+f*4; g.hy=run?15.6:anim==='look_up'?13.6:14.4;
      g.paws = false; g.hind = false; g.tailMode = anim === 'idle' || anim === 'eat' ? 'sit' : 'walk';
      if (run && g.ear === 'up') g.ear = 'back';
    }
    g.f = f; g.t = t; g.anim = anim;
    motion(g,p,drinking);
    if(side&&p.deskTravel&&p.deskTravel.move<1&&!p.portrait&&!p.transform&&greetPaws.has(p.species)&&
      (g.walk||anim==='idle'||anim==='sit'))gather(g,p,p.deskTravel);
    if(side&&!p.portrait&&!p.transform&&!p.folioPortrait&&g.stand&&STAND_IDLE.has(p.species)&&
      (g.walk||anim==='idle'))fieldStride(g,p);
    if(p.greeting&&!groundBirds.has(p.species)&&!airPets.has(p.species)&&side&&!p.portrait&&!p.transform&&!p.petting&&(anim==='sit'||anim==='idle'))hello(g,p);
    if(sp==='rabbit'&&side&&!p.portrait&&p.hopCycle!=null&&(anim==='jump'||anim==='fall'||anim==='land')){
      hopShape(g,p);
    } else if(sp==='rabbit'&&g.walk&&!p.portrait&&!PP.G?.isle) {
      // 兔子有一小段腾空，同步蹬后足，落地时前爪先接住身体。
      const s=g.step,fast=anim==='run',fly=[0,0,.35,1,.72,.15,0,0][s];
      g.stand=g.bound=true;g.paws=g.hind=false;
      g.bx=16-f*(2.4+fly);g.by=22.5-fly*(fast?4.1:2.8)+(s===1||s===6?.5:0);
      g.brx=7.2+fly*(fast?1:.45);g.bry=5.5-fly;
      g.hx=16+f*(3.25+fly*1.9);
      g.hy=g.by-6.4+[-.3,.2,-.4,0,1.4,2.1,.7,-.2][s];g.hrx=7.2;g.hry=6;
      g.trail=(fast?2:1)+[0,0,1,3,5,5,2,1][s];
    }
    if(g.walk&&side&&!p.portrait&&minnowKinds.has(p.species))scurry(g,p.species);
    if(p.stretchAt!=null&&side&&anim==='stretch'&&!airPets.has(p.species)&&greets(p.species))loosen(g,p,sp);
    if(side&&groundBirds.has(p.species)&&!p.portrait&&!p.folioPortrait&&!p.transform&&!p.back&&!p.flying&&!p.struggle&&
      (g.walk||anim==='idle'||anim==='sit'||anim==='look_up'||g.bow))groundStep(g,p);
    if (X && X.geo) X.geo(g, p);
    if(side&&!p.portrait&&anim==='lie'&&p.quarter!=null&&!p.transform){
      // 绕脊柱翻身。压在地面的背毛固定，颈部后仰比肩部慢一点。
      const u=g.flop=Math.min(1,Math.abs(p.quarter)*.5),rock=Math.sin(t*6.23)*u;
      g.hx+=f*(2.26*u+.28*rock);g.hy+=2.74*u+.38*rock;g.hrx-=.42*u;
      g.bx-=f*(1.64*u+.31*rock);g.bry+=1.83*u;g.by+=(29.15-g.bry-g.by)*u;
      g.paws=u<.04;g.wag=1.48+3.44*u;if(u>.24)g.ear='relax';
    }
    if(side&&g.stand&&g.rest&&!p.portrait&&!p.folioPortrait){
      // 耳、角和鬃毛都有实际厚度。站住探看时转动耳廓、把重心留在肩后，
      // 让完整贴纸在光标旁停住。
      g.perk=true;
      const id=p.species;
      const limit=id==='lion'&&C.mane?4.18:id==='yak'?4.06:id==='cow'?4.95:id==='hippo'?5.08:5.71;
      const room=(g.hx-16)*f;
      if(room>limit-.62)g.hx=16+f*(limit-.62+.62*Math.tanh((room-limit+.62)/.62));
    }

    if (side && anim==='held') {
      g.swing=Math.max(-3.3,Math.min(3.3,p.swing||0));
      if(!custom)carryPose(g,p);
    }

    if (sp === 'penguin') drawPenguin(b, p, g);
    else if (sp === 'hamster') drawHamster(b, p, g);
    else if (sp === 'frog') drawFrog(b, p, g);
    else if (sp === 'chick') drawChick(b, p, g);
    else if (sp === 'duck') drawDuck(b, p, g);
    else if (sp === 'hedgehog') drawHedgehog(b, p, g);
    else if (sp === 'turtle') drawTurtle(b, p, g);
    else if (sp === 'crab') drawCrab(b, p, g);
    else if (sp === 'octopus') drawOctopus(b, p, g);
    else if (X && X.custom) X.custom(b, p, g, HP);
    else {
      drawTail(b, sp, C, g); if (X && X.tail) X.tail(b, C, g, HP, p);
      if (sp === 'dragon') {
        const fly=['jump','fall','dance'].includes(anim)||p.struggle;
        const lift=fly?Math.round(3.2*Math.sin(t*10)):g.fan?g.fan:Math.round(1.15*Math.sin(t*2.1));
        // 翼骨先起，翼膜落后四分之一拍。
        const tip=fly ? Math.round(2.4*Math.sin(t*10-1.3)) : Math.round(lift*.57);
        for (const d of [-1,1]) {
          const flex=g.mantle,open=flex?flex.open-.7*flex.fold:0;
          const x=g.bx+d*(fly?15.7:g.lie?11:13.6+.46*open);
          const y=g.by-(fly?11:g.lie?6:9)+lift*(1-Math.abs(open)*.8)-4.7*open;
          const root=g.bx+d*4, mid=g.bx+d*9, trail=y+7+tip+(flex?1.88*open-1.28*flex.trail:0);
          poly(b,[[root,g.by-3],[x,y-1],[x+d*.65,trail],[x-d*3,trail-1.4],
            [mid,g.by+1],[root,g.by+1]],C.dark);
          poly(b,[[root,g.by-3],[x-d*.75,y+1.3],[x-d*.9,trail-1.8],[mid,g.by-3],[mid,g.by-1]],C.inner);
          for(let i=1;i<4;i++) b.setOn(x-d*i,y+i*.66,C.light);
          b.setOn(x-d*2,trail-3,C.light);
          if(b.fine) {
            const rib=tint(C.inner,.28,0);
            stitch(b.fine,x-d*1.34,y+1.5,mid,g.by-3,rib,C.inner);
            stitch(b.fine,x-d*1.48,y+2.2,mid+d,trail-1.7,rib,C.inner);
            stitch(b.fine,x-d*1.34,y+1.5,x-d*.82,trail-2,tint(C.inner,.55,1),C.inner);
          }
        }
      }
      const fold=b.fine&&sp==='rabbit'&&(g.lie||g.ear==='relax')?b.fine:null;
      if(fold)b.fine=null;
      if (X && X.ears) X.ears(b, C, g, HP, p); else drawEars(b, sp, C, g, p);
      if(fold){
        b.fine=fold;
        foldedRabbit(fold,C,g,p.species==='arctichare');
      }
      if (X && X.back) X.back(b, C, g, HP, p);
      haunches(b,C,g,sp);
      if(g.long&&g.stand){
        // 抬头、俯身和伸颈时，颈背由肩前缘连续接到耳下，喉咙要留一点浅色。
        const x0=g.bx+f*(g.brx-2.62),x1=g.hx-f*2.28;
        jointLine(b,x0,g.by-.58,x1,g.hy+1.18,2.61,2.16,C.base);
        jointLine(b,x0+f*1.37,g.by-.57,x1+f*1.17,g.hy+1.19,.96,.81,C.light);
      }
      if (g.stand) drawLegs(b, C, g, false);
      ell(b, g.bx, g.by, g.brx, g.bry, C.base);
      if (g.stand) drawLegs(b, C, g, true);
      if (X && X.body) X.body(b, C, g, HP, p);
      // 后脚（跳跃/悬空时）
      if (side && g.hind) suspendedFeet(b,C,g,sp);
      else if (g.hind) {
        rect(b, Math.round(g.bx - g.pawSpread - 1.5), g.pawY + 1 - g.pawL, 3, 2, C.paw);
        rect(b, Math.round(g.bx + g.pawSpread - 1.5), g.pawY + 1 - g.pawR, 3, 2, C.paw);
      }
      if(g.bow)frontPaws(b,C,g,sp,true);
      // 头
      if (X && X.behindHead) X.behindHead(b, C, g, HP, p);
      ell(b, g.hx, g.hy, g.hrx, g.hry, C.base);
      if (X && X.head) X.head(b, C, g, HP, p);
      if(sp==='cat'||sp==='dog'||sp==='rabbit') {
        for(const d of [-1,1]) {
          const x=g.hx+d*(g.hrx-1.8),y=g.hy+1.5;
          ell(b,x,y,sp==='cat'?2.65:2.22,g.stand?2.05:2.7,C.base);
          if(sp==='cat')b.setOn(x+d*.7,y+1,C.dark);
        }
      }
      if (sp === 'fox') {
        // 狐狸蓬松的腮毛
        poly(b, [[g.hx - g.hrx + 0.5, g.hy - 0.5], [g.hx - g.hrx - 1.8, g.hy + 3.5], [g.hx - g.hrx + 3, g.hy + 4.5]], C.light);
        poly(b, [[g.hx + g.hrx - 0.5, g.hy - 0.5], [g.hx + g.hrx + 1.8, g.hy + 3.5], [g.hx + g.hrx - 3, g.hy + 4.5]], C.light);
      }
      // 胡须放在内描边之后，避免四条细线各自膨胀成粗黑条。
    }

    if(g.flop!=null){
      // 背毛压在同一条地平线上。用短弧补足呼吸和像素取整留下的半格缝。
      ell(b,g.bx-.57*f,28.52,3.83+g.flop,1.03,C.base);
      if(g.flop)rollPads(b,p,g,false);
    }
    volume(b);
    // 细小的蹼趾单独分色，不能在羽毛的边缘阴影里缩成一块深褐色。
    if(g.stepBird)groundFeet(b,p,g);
    outlineSel(b);

    // ===== 轮廓内的细节 =====
    if (!custom) {
      drawCoat(b, sp, C, g); if (X && X.coat) X.coat(b, C, g, HP, p);
      if(g.bound) {
        const x=g.bx-f*3.45,y=g.by;
        for(const [dx,dy] of [[0,-2],[1,-2],[2,-1],[3,0],[3,1],[3,2],[2,3]])
          b.setOn(x+f*dx,y+dy,C.dark);
        b.setOn(x-2*f,y-1,C.light);b.setOn(x-f,y-1,C.light);
      }
      if (!p.back && !g.lie) {
        const shine=tint(C.base,.44,1),soft=tint(C.base,.24,1);
        // 顺着头顶曲线的两撮短毛。保留额纹、斑点与角根的颜色。
        const stripe = (x,y,col) => {x=Math.round(x);y=Math.round(y);if(b.get(x,y)===C.base)b.set(x,y,col);};
        for (const [x,y] of [[-4,2],[-3,2],[-3,1],[-2,1],[2,2],[3,2]]) stripe(g.hx+x,g.hy-g.hry+y,x<0?shine:soft);
        const under=Math.round(g.hy+g.hry);
        for(let dx=-3;dx<=3;dx++) {
          const x=Math.round(g.hx)+dx,y=under-(Math.abs(dx)===3?1:0);
          const c=b.get(x,y);
          if(c===C.base||c===C.light)b.set(x,y,tint(c,.22,0));
        }

      }
      lapCoat(b,C,g,sp);
      if(b.fine)coatThreads(b.fine,C,g,p.species);
      if(g.paws && !g.hind)frontPaws(b,C,g,sp);
      else if(side && g.hind)suspendedHands(b,C,g,sp);
    }

    // 每只眼睛的中心在这帧绘制时确定。配饰和抚摸共用这个位置，低头和转身也能跟上。
    if(g.flop)rollPads(b,p,g,true);
    b.eyes = [];
    b.tallEyes = !g.stand && !g.lie && ['cat','dog','fox','rabbit','hamster','penguin','dragon','otter','meerkat','monkey'].includes(sp);
    /* 第三人称从背后看：不画脸（眼睛、鼻子、嘴），后脑勺上加一点暗色，看着就是背影 */
    if (p.back && !p.portrait) { for (let y = Math.round(g.hy + 1); y <= Math.round(g.hy + g.hry - 1); y++) for (let x = Math.round(g.hx - g.hrx + 2); x <= Math.round(g.hx + g.hrx - 2); x++) { const c = b.get ? b.get(x, y) : null; if (c && c !== K) b.set(x, y, tone(C.base, -0.08)); }
      for (let y = Math.round(g.by - g.bry + 1); y <= Math.round(g.by + g.bry - 1); y++) for (let x = Math.round(g.bx - g.brx + 1); x <= Math.round(g.bx + g.brx - 1); x++) { if (((x - g.bx) / g.brx) ** 2 + ((y - g.by) / g.bry) ** 2 > 0.8) continue; const c = b.get(x, y); if (c && c !== K) b.set(x, y, tone(C.base, -0.04)); } }
    else if (!(X && X.face && X.face(b, p, g, HP))) drawFace(b, p, g, X);
    if (b.eyes.length) {
      const a = b.eyes[0], z = b.eyes[1] || a;
      b.head = [(a[0] + z[0]) / 2 + .5, a[1] + .5];
    }
    if ((sp === 'cat' || sp === 'fox') && !p.back) drawWhiskers(b,g,tint(C.dark || C.base,.48,0));
    if(g.wash>0 && !g.hoof && !custom && !p.back) {
      const x=Math.round(g.hx-f*(g.wash===1?1.4:g.wash===2?4.2:6.8)),y=Math.round(g.hy+(g.wash===3?2.8:g.wash===2?4.6:6.9));
      const paw=C.paw||C.light;
      rect(b,x-1,y-1,3,4,tint(paw,.55,0));
      rect(b,x-2,y,5,2,tint(paw,.48,0));
      rect(b,x-1,y,3,2,tint(paw,.46,1));
      b.set(x,y+1,'#ed878a');b.set(x-1,y,'#f7b89f');b.set(x+1,y,'#f7b89f');
      if(g.wash===1 && !p.thinking)b.set(x+f,y-1,'#ee7594');
    }
    const q = p.__geo;
    if (p.hat && !q?.curl) {
      const hatX = q?.hatX ?? g.hx, hatY = q?.hatY ?? g.hy - g.hry + 6.5;
      const eyeY = b.eyes[0]?.[1];
      // 最宽的帽檐在锚点上方四格，脸部上缘另留一格给抬眼。
      const anchor = eyeY == null ? hatY : Math.min(hatY, eyeY);
      drawHat(b, p.hat, hatX, anchor, f);
    }

    // 过热逐渐染暖毛色。眼白、瞳孔、冷色反光和键盘的颜色不随之变红。
    if (p.heat > 0.05) {
      const level=Math.min(12,Math.round(p.heat*12));
      warmCoat(b.d,level);
      if(b.fine)warmCoat(b.fine.d,level);
    }

    if (keyboard) drawKeyboard(b,p,g);
    else if(g.anim==='eat') dish(b,p,g);
    if (responding && p.petting > .08) {
      // 摸头爱心从侧边升起。兔耳向后压，心从脸前浮起，避开会动的耳尖。
      const side=b.fine&&sp==='rabbit'?-f:f;
      const x=(side>0?4:27)+Math.round(g.rub*.7);
      let y=Math.round(-3+9*p.petting);
      const near=(x1,y1,w,h)=>{
        if(!b.fine)return false;
        for(let j=2*y1-2;j<2*(y1+h)+2;j++)for(let i=2*x1-2;i<2*(x1+w)+2;i++)
          if(b.fine.get(i,j))return true;
        return false;
      };
      if(b.fine){
        y=Math.round(-6+7*p.petting);
        while(y>-7&&near(x-2,y,5,4))y--;
      }
      if(p.petting>.17&&p.petting<.49&&!near(x-side*3-1,y+5,3,2)){
        b.set(x-side*3,y+5,'#ffc1a7'); b.set(x-side*4,y+6,'#f87b90'); b.set(x-side*2,y+6,'#f87b90');
      }
      rect(b,x-2,y,2,1,'#dc426a'); rect(b,x+1,y,2,1,'#dc426a');
      rect(b,x-2,y+1,5,1,'#ff7890'); rect(b,x-1,y+2,3,1,'#ef547f');
      b.set(x,y+3,'#bc3658'); b.set(x-1,y+1,'#ffdfcc');
    }
    // 白色外描边：贴纸感，任何壁纸上都清楚
    sceneRim(b, p);

    const air=p.transform&&(p.sky||anim==='jump'||anim==='fall');
    const out=transformStamp(b,p.transform,air,p.quarter,p.bounds);
    if(b.fine&&(out!==b||p.bounds&&(p.bounds[0]<20||p.bounds[1]<20||p.bounds[2]<39))){
      out.fine=transformStamp(b.fine,p.transform,air,p.quarter,p.bounds,b.head,b.eyes);
      if(out.fine.head){out.head=out.fine.head;out.eyes=out.fine.eyes;}
    }
    return out;
  }

  // 同一个节拍驱动肩、手、键盘与弹出的字母。键盘正对玩家，左右不随身体镜像。
  const keysBySpecies = {
    hoof: ['pig','cow','yak','alpaca','sheep','deer','antelope','zebra','hippo','camel'],
    wing: ['chick','duck','parrot','seagull','albatross'],
    flipper: ['penguin','seal','turtle','shark'],
    small: ['hamster','marmot','hedgehog','porcupine','meerkat','monkey','otter'],
    claw: ['crab'], arm: ['octopus'], web: ['frog'], snout: ['gardeneel'], fold: ['bat'],
  };
  const keyStyles = new Map(Object.entries(keysBySpecies).flatMap(([style,names]) => names.map(name=>[name,style])));
  function keyPose(p) {
    const phase = p.keyPhase ?? 0, side = phase < 2 ? -1 : 1;
    const down = !!(phase & 1), age = p.keyAge ?? (down ? 0 : 220);
    // 压到底 → 松开弹高一格 → 两爪悬着等下一拍。手不再自行循环敲击。
    const rebound=!down&&age<148;
    const y=down?28:rebound?24:age<198?25:26;
    return {style:keyStyles.get(p.species)||'paw',side,down,y,rebound,x:side<0?11:20};
  }
  // 每行五格，原点是接触键面的末端。前臂和手掌分开，抬手时露出键盘后缘。
  const handPixels = {
    paw:    ['.hff.','khfhk','kfsfk','.kkk.'],
    small:  ['.hhf.','khspk','.kkk.'],
    hoof:   ['kfffk','khffk','kpspk','kk.kk'],
    web:    ['.khk.','.kfk.','kfffk','pfpfp'],
    claw:   ['khff.','kffsk','kfkfk','.k.k.'],
    arm:    ['.khk.','.kfpk','..ksk','...k.'],
    wing:   ['khffk','.kfhk','..ksk','...k.'],
    flipper:['khffk','.kfsk','..kfk','...k.'],
    fold:   ['khsfk','.kshk','..kfk','...k.'],
  };
  // 左爪的十列小稿。最下行同时是按下的键程终点。翻到右侧时连同拇趾一起翻面。
  const closeHands={
    paw:    ['...hhhh...','..hhffff..','.khhhfffk.','khhffffffk','khffhfhfsk','kffsffsffk','.kssffssk.','..kkkkkk..'],
    small:  ['...hhff...','..khhffk..','.khhfhffk.','.kffsffsk.','..kssfsk..','...kkkk...'],
    hoof:   ['.kffffffk.','.khhhhhfk.','.khfffffk.','khffffffsk','kpppssppsk','kppsksppsk','ksskkksssk','.kk...kkk.'],
    web:    ['...khfk...','...khfk...','..khffsk..','..khfffk..','.khffffsk.','kphfppffpk','ppk.pp.kpp','pp..pp..pp'],
    claw:   ['.khhhfff..','khhhffffk.','khhffffssk','khffsssfsk','khffkkffsk','.kffk.kfsk','.ksk..ksk.','..k....k..'],
    arm:    ['..khhfk...','..khffk...','..khffsk..','..kffppk..','...kffssk.','....kffsk.','.....kpk..','......k...'],
    wing:   ['khhhhfffk.','khhhffffk.','.khhffffk.','..khhffsk.','...khffsk.','....khfsk.','.....kfsk.','......kk..'],
    flipper:['.khfffffk.','.khfffffk.','.khffffsk.','..khfffsk.','...khffsk.','....kffsk.','.....kssk.','......kk..'],
    fold:   ['khhfffssk.','khhhffsffk','.khhffsffk','..kkhfskk.','....khffk.','.....khfk.','......ksk.','.......k..'],
  };
  function keyHand(b, p, g, d, x, y) {
    const {style} = g.keys, C = p.pal;
    const fan = style === 'wing' || style === 'flipper' || style === 'fold';
    const shell = style === 'claw', arm = style === 'arm', hoof = style === 'hoof';
    const fur = fan ? C.wing || (['seal','shark','albatross','seagull'].includes(p.species) ? C.dark : C.base) : C.base;
    const end = hoof ? C.paw : fan || shell || arm || style === 'web' ? fur : C.socks || C.paw || C.base;
    // 黑毛和深色翅膀借键盘的暖光提亮一点，手指不会融进深色边框。
    const tip = lidColor(end)===K ? end : tint(end,.21,1);
    const colors = {
      k: '#362535', f: tip, s: tint(tip,hoof ? .5 : .28,0), h: tint(tip,.52,1),
      p: hoof ? tint(tip,.14,1) : style==='web' ? tint(tip,.65,1) : arm ? C.light : tint(tip,.17,0),
    };
    const rows = handPixels[style];
    // 朝外的翅根、蟹肘与章鱼腕向里弯，猫爪和蹄子从肩下向前伸。
    const span = shell ? 9 : fan ? (p.species === 'bat' ? 7 : 8) : arm ? 6 : style==='small' ? 4 : 6;
    const shoulder=15.5+d*span+g.swayX*.5;
    const start = fan ? (p.species === 'shark' ? 18 : 21) : shell ? 19 : style==='paw'||hoof ? 21 : 22;
    const join = y - rows.length + 2;
    const edge=tint(fur,.44,0), rim=tint(fur,.3,1);
    const wing=b.fine&&(style==='wing'||style==='fold')?b.fine:null;
    if(wing){
      // 肩根、外弯的腕和触键的翼尖是一条曲线。抬翼时收拢，不把上臂画成一根横杆。
      b.fine=null;
      const ax=16+d*(style==='fold'?5.39:6.19)+g.swayX*.49;
      const ay=style==='fold'?21.55:Math.max(18.87,Math.min(20.64,(p.__geo?.cy??20)+.76));
      const ex=x+.5+d*1.19,ey=y-2.29;
      const control=Math.max(ax*d,ex*d)+(style==='fold'?1.86:2.4);
      const steps=12;
      for(let i=0;i<=steps;i++){
        const t=i/steps,u=1-t;
        const cx=ax*u*u+2*d*control*t*u+ex*t*t,cy=ay+(ey-ay)*(t*.68+.32*t*t);
        const r=1.47+.68*Math.sin(Math.PI*t);
        ell(wing,cx*2,cy*2,2*r,2.84,colors.k);
        ell(wing,cx*2,cy*2-.44,2*r-1.16,2.77,fur);
        const light=cx+d*(r-.97);
        wing.set((light*2),cy*2-.88,i<4?colors.h:colors.f);
        if(i%4===2)wing.set((cx-d*.72)*2,cy*2+.26,colors.s);
      }
    }
    for (let j=start;j<=join;j++) {
      const u = (j-start)/Math.max(1,join-start);
      const wrist = fan||shell||arm ? x+d : x;
      const m = Math.round(shoulder+(wrist-shoulder)*u + (fan||shell||arm ? d*Math.sin(Math.PI*u) : 0));
      const narrow = arm || style==='web' || style==='small';
      rect(b,m-1,j,3,1,fur);
      b.set(m-d,j,edge); b.set(m+d,j,rim);
      if (!narrow) {
        b.set(m+2*d,j,j===start ? edge : colors.k);
        b.set(m-2*d,j,edge);
      }
      if (arm && (j&1)) b.set(m,j,C.light);
    }
    if(wing)b.fine=wing;
    const center = shell || fan || arm ? 1 : 0;
    const fine=b.fine;
    if(fine) {
      b.fine=null;
      const pose=closeHands[style],cx=x*2+1+d*center*2,ty=(y+1)*2-pose.length;
      for(let j=0;j<pose.length;j++)for(let i=0;i<10;i++){
        const col=colors[pose[j][i]];
        if(col)fine.set(cx+(d<0?i-5:4-i),ty+j,col);
      }
      if(g.keys.side===d) {
        if(g.keys.rebound&&(style==='paw'||style==='small')){
          const v=y*2-1;
          rect(fine,cx-2,v,4,1,'#ed9192');rect(fine,cx-1,v-1,2,1,'#ed9192');
          for(const dx of [-2,0,2])fine.set(cx+dx,v-2,'#fdb4a2');
        }else if(g.keys.down&&!hoof) {
          rect(fine,2*x,2*y-1,2,1,d<0?'#ffc08e':'#8fddc9');
        }
      }
    }
    for(let j=0;j<rows.length;j++) for (let i=0;i<5;i++) {
      const color = colors[rows[j][i]];
      if (color) b.set(x - d*(i-2-center), y-rows.length+j+1, color);
    }
    if(g.keys.side===d) {
      if(g.keys.rebound && (style==='paw'||style==='small')) {
        // 抬腕时能看见掌垫，落下时收起。接触点紧挨按键，反光与两侧键色对应。
        b.set(x,y-1,'#f7a198');
        b.set(x+d,y-2,style==='paw'?'#ffc2ae':colors.h);
      } else if(g.keys.down && !hoof) {
        b.set(x,y-1,d<0?'#ffc08e':'#8fddc9');
      }
    }
    if(fine)b.fine=fine;
  }
  function drawKeyboard(b,p,g) {
    const {style,x,side,down,y}=g.keys;
    const ink='#3a2738', tray='#83697d', pearl='#fff5de', bevel='#d6bdb2';
    const peach='#f88f55', mint='#42c4b3';
    const fine=b.fine;
    if(fine) {
      b.fine=null;
      rect(fine,10,52,44,10,ink);rect(fine,8,54,48,6,ink);rect(fine,9,53,46,8,ink);
      rect(fine,10,53,44,7,tray);rect(fine,10,59,44,1,'#664760');
      for(let i=0;i<8;i++) {
        const k=5+3*i,u=2*k,v=down&&k===x?56:54;
        const color=v===56?(side<0?peach:mint):i===2?'#ffd1a8':i===5?'#a7e7d5':pearl;
        rect(fine,u,v,4,4,v===56?'#fff5b7':bevel);
        rect(fine,u,v,4,2,color);rect(fine,u,v,3,1,'#fffdf4');
        rect(fine,u,v+3,4,1,v===56?color:'#b19092');
      }
      rect(fine,26,58,12,1,'#fff5de');rect(fine,26,59,12,1,bevel);
    }
    rect(b,5,26,22,5,ink); rect(b,4,27,24,3,ink);
    rect(b,5,27,22,3,tray);
    for (let i=0;i<8;i++) {
      const k=5+i*3, active=down && k===x;
      rect(b,k,active?28:27,2,1,active ? (side<0?peach:mint) : i===2 ? '#ffd1a8' : i===5 ? '#a7e7d5' : pearl);
      rect(b,k,active?29:28,2,1,active ? '#fff5b7' : bevel);
    }
    rect(b,14,29,4,1,'#f1dcc5');
    if(fine)b.fine=fine;
    if (style !== 'snout') {
      for (const d of [-1,1]) {
        const contact=down && d===side;
        const reach=(d<0?11:20)-(contact?0:d);
        keyHand(b,p,g,d,reach,d===side ? y : down ? 25 : 26);
      }
    } else if (down) {
      // 花园鳗用吻端轻点。头跟着键位弯下去，没有悬空的爪子。
      b.set(x,26,p.pal.base); b.set(x,27,p.pal.nose);
    }
    if (down) {
      rect(b,x-1,29,4,2,side<0?peach:mint);
      rect(b,x,29,2,1,'#fff7a8');
      if(fine) {
        rect(fine,x*2-2,61,8,1,ink);rect(fine,x*2,58,4,1,'#fffde8');
        fine.set(x*2-2,58,'#ffe9b3');fine.set(x*2+5,58,'#ffe9b3');
      }
    }
  }

  // 食物用真实照料菜单里的物种偏好取形。缩成三行，留出咬合和眼白。
  const crumb={k:'#5c3b45',s:'#93604e',w:'#f6e9ca',y:'#ebb45e',g:'#759556',
    l:'#aec378',r:'#be5f4b',o:'#df9257',b:'#73a1bc',i:'#a3ced1',p:'#ec9b85'};
  const bites={
    fish:['.iii.b','bkbibb','.bbb.b'],bone:['ww..ww','.wwww.','ww..ww'],carrot:['ll.g..','.gooo.','..rooo'],
    shrimp:['.rrp..','prr.r.','.prrp.'],meat:['.prrr.','prwrpw','.rrrp.'],kelp:['g.l..g','g.l.gl','.glgg.'],
    berry:['.gl.g.','rp.rrp','rrr.rr'],chili:['....lg','..prr.','rrr...'],apple:['..lg..','.prrr.','.rrrp.'],
    melon:['.rkrr.','lprrpl','.gggg.'],banana:['y....s','yww.yy','.yyyy.'],hay:['gl..lg','.lg.gl','gllgg.'],
    seed:['..yy..','ys.sy.','sys.ys'],bread:['.oy.y.','wy.owy','yyoyoy'],corn:['..y.oy','yyw.y.','owyyy.'],
    worm:['....rp','p..rr.','rrpr..'],fly:['.wi.w.','..kkk.','.k.k..'],shell:['.iwwi.','biwibb','.bbbb.']
  };
  const swimmers=new Set(['seal','shark','crab','turtle','octopus','gardeneel']);
  function dish(b,p,g) {
    if(g.anim!=='eat'||(!g.drinking&&p.mouth!=='chew')||p.species==='hamster'||p.species==='marmot'
      ||p.scene||p.portrait||p.back||p.transform||PP.G?.isle||p.atBowl||!b.head)return;
    const water=g.drinking, id=p.species,f=g.f, aquatic=swimmers.has(id), nibble=g.bite===2;
    const plate=id==='otter'?'shell':PP.SPECIES?.[id]?.favIcon;
    const art=bites[plate]||bites.seed;
    const x=16+f*(id==='camel'?11:g.stand?(id==='lion'?4:6):id==='bat'?0:id==='duck'?5:small.has(id)?3:4), y=25;
    const serving=(left,bottom)=>{
      for(let j=nibble?1:0;j<3;j++) for(let i=0;i<6;i++){
        const color=crumb[art[j][i]];
        if(!color)continue;
        const ax=left+i*f, ay=bottom+j-2;
        if(aquatic) {
          if(j===2||art[j+1]?.[i]==='.')b.set(ax,Math.min(29,ay+1),'#4a3945');
          if(i===5||art[j][i+1]==='.')b.set(ax+f,ay,'#634654');
        }
        b.set(ax,ay,color);
      }
    };
    if(aquatic) {
      const eel=id==='gardeneel';
      const mx=Math.round(b.head[0])+(eel?2*f:0), my=Math.round(b.head[1])+(eel?2:id==='crab'?8:4);
      if(water) {
        if(nibble){b.set(mx+f,my,'#93c3cc');b.set(mx+2*f,my-1,'#e2f4e9');}
      } else {
        const left=Math.max(3,Math.min(28,mx+f*(2-g.bite)));
        serving(left,Math.min(29,my+(nibble?1:2)));
      }
      return;
    }
    const clay=water?'#3a8584':'#bd6345', dark=water?'#285461':'#874c3f', rim=water?'#f8edb2':'#ffdb8e';
    rect(b,x-6,y,13,3,K); rect(b,x-5,y+3,11,2,K); rect(b,x-4,y+5,9,1,K);
    rect(b,x-5,y,11,1,'#654042'); rect(b,x-5,y+1,11,1,rim);
    rect(b,x-5,y+2,11,1,clay); rect(b,x-4,y+3,9,1,clay); rect(b,x-4,y+4,9,1,dark);
    b.set(x-3,y+2,rim);b.set(x+3,y+2,dark);b.set(x-2,y+3,rim);b.set(x+2,y+3,rim);
    if(water) {
      rect(b,x-4,y,9,1,'#7cb7cf');
      rect(b,x-4+(g.bite===2?0:1),y,2,1,'#e0fffb');
      b.set(x+4-g.bite,y,'#cff7ff');
      if(g.bite===2) {
        b.set(x-f,y-1,'#f79394');b.set(x-f,y,'#ce6981');
        b.set(x+3*f,y-2,'#63d5e2');b.set(x+3*f,y-1,'#dbffff');
      }
    } else serving(x-f*2,y);
  }

  const lapPets = new Set(['cat','dog','rabbit','fox','dragon','otter','monkey','meerkat']);
  function haunches(b,C,g,sp) {
    if(g.stand || g.lie || g.hind || g.anim==='held' || g.anim==='shell' || g.keys || !lapPets.has(sp))return;
    for(const side of [-1,1]) {
      const x=g.bx+side*(g.brx-1.2), y=25.8-(side<0?g.pawL:g.pawR)*.15;
      ell(b,x,y,sp==='rabbit'?3.35:2.15,2.95,C.base);
      ell(b,x+side*.6,y+1.5,1.9,1.3,C.paw||C.light);
    }
  }

  // 落地时掌垫压住脚背。舔爪和洗脸时从肩部画到手腕，不让掌心在胸口漂浮。
  function frontPaws(b,C,g,sp,under=false) {
    const {f,bx,by,hx,hy,lie,pawY,wash,hoof}=g;
    const base=C.base, fur=sp==='fox'?C.socks:C.paw||C.light, rim=tint(base,.42,0);
    const seam=tint(fur,.54,0), top=tint(fur,.5,1);
    for(const side of [-1,1]) {
      if(g.hello?.side===side&&g.hello.amount>.09){
        wave(b,C,g,g.hello.x,g.hello.y,side,g.hello.amount);continue;
      }
      const raising=side===-f && wash>0 && !hoof;
      const push=side<0 ? g.pawL : g.pawR;
      const closed=raising && wash>1;
      const x0=lie?hx:bx;
      let x=Math.round(raising ? hx+side*(wash===1?1.4:wash===2?4.2:6.8) : x0-.5+side*g.pawSpread);
      let y=Math.round(raising ? hy+(closed ? wash===3?2.8:4.6 :6.9) : pawY-push);
      if(g.risePalm?.side===side){
        const {move,reach,sway,tilt}=g.risePalm;
        x=Math.round(x+side*(5.43*move+2.13*reach+1.22*sway));
        y=Math.round(y-4.3*move-2.22*reach-.57*sway-1.374*tilt*reach);
      }
      if(g.rubHands){
        const {move,reach,sway}=g.rubHands;
        x=Math.round(x+f*(2.2*move+.52*sway)+side*(.6*reach-.57*move));
        y=Math.round(y-1.78*move+.46*reach-side*.716*sway);
      }
      if(g.sentry){
        x=Math.round(x+f*.82*g.sentry.trail-.76*side*g.sentry.lift);
        y=Math.round(y-2.74*g.sentry.lift);
      }
      if(g.bow){
        const {t,low,press,reach}=g.bow,near=side===f;
        const pull=near?reach:ease((t-.063)/.393)-ease((t-.521)/.38);
        x=Math.round(x+f*(low*4.8+pull*(sp==='rabbit'?7.56:10.75)));
        if(under){
          const hx=bx+side*2.68+f*1.62,hy=by+.73;
          const elbow=bx+side*2.19+f*(2.31+3.61*pull);
          const shade=near?base:tint(base,.21,0);
          jointLine(b,hx,hy,elbow,25-.93*press,2.3,1.92,shade);
          jointLine(b,elbow,25-.93*press,x-f*.58,y-.7,2.07,1.51,shade);
          ell(b,x,y,2.1,1.43,fur);
          continue;
        }
      }
      if(!lie && g.anim!=='eat' && (g.anim!=='stretch'||lapGuests.has(sp)&&g.rest) && g.anim!=='land' && g.anim!=='crouch') {
        const sy=Math.max(18,Math.min(23,by-1)),sx=Math.round(bx-.5+side*(g.brx-2));
        const steps=Math.max(1,Math.round(Math.hypot(x-sx,y-sy)));
        for(let j=0;j<=steps;j++) {
          const a=j/steps, cx=Math.round(sx+(x-sx)*a+side*(raising?2:1)*Math.sin(a*Math.PI));
          const cy=Math.round(sy+(y-sy)*a);
          b.set(cx-side*2,cy,rim);
          rect(b,cx-1,cy,3,1,base);
          b.set(cx+side,cy,side>0?tint(base,.18,0):tint(base,.29,1));
          if(raising||push>1)b.set(cx+side*2,cy,rim);
        }
      }
      const fine=b.fine;
      if(fine) {
        b.fine=null;
        const u=x*2+1, v=y*2+1, lift=raising||push>0||g.risePalm?.side===side&&g.risePalm.move>.39;
        const sole=raising?seam:tint(seam,.38,0);
        // 抬掌时露出肉垫，着地的两只脚各有独立脚趾和贴地阴影。
        ell(fine,u,v+1,4.6,3.45,sole);
        ell(fine,u,v+.4,4.1,2.95,seam);
        ell(fine,u,v+.25,3.35,2.5,fur);
        rect(fine,u-2,v-2,2,1,top);
        if(hoof){
          rect(fine,u-1,v+1,2,3,seam);fine.set(u,v+3,sole);
        }else if(lift) {
          ell(fine,u,v+1,2,1.3,'#ec8e8c');
          for(const dx of [-2,0,2])fine.set(u+dx,v-1,'#f9b4a4');
        }else {
          for(const dx of [-2,1])fine.set(u+dx,v+2,tint(fur,.34,0));
          rect(fine,u-1,v+3,2,1,tint(fur,.38,0));
        }
      }
      rect(b,x-1,y,3,2,fur);
      for(const d of [-1,1]) {
        b.set(x+2*d,y,seam);
        b.set(x+2*d,y+1,seam);
      }
      b.set(x-1,y,top);
      b.set(x,y+1,hoof?seam:tint(fur,.33,0));
      rect(b,x-1,y+2,3,1,raising?seam:tint(seam,.38,0));
      if(raising || push>0) {
        rect(b,x-1,y-1,3,1,rim);
        if(!hoof)b.set(x,y,'#f69392');
      }
      if(fine)b.fine=fine;
    }
  }

  // 胸口的逆毛、折叠的后爪和裹到身前的尾巴。由同一只伙伴的毛色派生，换装时也能保留。
  function lapCoat(b,C,g,sp) {
    if(!lapPets.has(sp)||g.stand||g.anim==='shell')return;
    const {hx,hy,bx,by,f}=g;
    if(g.lie) {
      const cy=by+2.1, tip=sp==='fox'?C.light:C.paw;
      if(sp==='cat'||sp==='fox') {
        const h=sp==='fox'?2.2:1.6;
        ell(b,bx-f,cy+.4,8.2,h,tint(C.base,.42,0),true);
        ell(b,bx-f,cy+.65,7.8,h-.42,C.base,true);
        if(C.pattern==='tabby'||C.pattern==='mackerel') {
          for(const s of [-4,-1,2]) rect(b,bx+f*s,cy,1,2,C.dark,true);
        }
        ell(b,bx+f*5.5,cy+.7,2.4,h-.35,tip,true);
      } else {
        for(const d of [-1,1]) {
          const x=hx+2*d;
          ell(b,x,cy,1.8,1.2,tip,true);
          b.setOn(x,cy+1,tint(tip,.4,0));
        }
      }
      return;
    }
    const y0=Math.round(hy+g.hry);
    if(y0>23||g.hind)return;
    const warm=tint(C.light,.3,1),shade=tint(C.light,.14,0);
    if(b.fine) {
      for(const d of [-1,1]){
        const x=bx+d*2.6;
        stitch(b.fine,x,y0+1.24,x-d*1.4,y0+2.1,shade);
        stitch(b.fine,x,y0+1.8,x-d*1.1,y0+2.55,warm);
        stitch(b.fine,x-d*1.34,y0+3.15,x-d*1.9,y0+3.9,shade);
      }
    }
    for(const d of [-1,1]) {
      const x=Math.round(bx+d*3);
      b.setOn(x,y0,shade);
      b.setOn(x-d,y0+1,C.light);
      b.setOn(x-d*2,y0+2,warm);
      if(sp==='cat'||sp==='fox')b.setOn(x-d*2,y0+3,shade);
    }
    if(sp==='cat'||sp==='dog')b.setOn(bx,y0+3,C.light);
  }

  // 同侧后脚比前脚晚换重心。支撑期向后推地，抬脚时折腕，脚尖先伸出去落地。
  // 四腿分两遍，远腿收进肚子下的阴影，近腿连接肩和后胯。
  const stance = [2,1,0,-1,-2,-2,0,2];
  const clearance = [0,0,0,0,0,1,2,1];
  // 真实跳跃由 Pet 的位移弧线带起，不在贴图中叠第二次跳高。肩先伸，足跟后收，耳尖有滞后。
  function hopShape(g,p) {
    const f=g.f,u=p.hopCycle,run=p.hopFast;
    const hop=Math.min(1,u/.62),inAir=Math.sin(hop*Math.PI);
    const take=Math.max(0,1-hop*2.26), land=Math.max(0,2.13*hop-1.13);
    const press=u<=.62?0:Math.sin(Math.PI*(u-.62)/.38);
    const kick=Math.sin(Math.PI*Math.min(1,hop*1.55)),reach=kick*(run?1:.79);
    g.stand=g.bound=true;g.paws=g.hind=false;
    g.bx=16-f*(2.09+reach*.82);g.by=22.18-reach*1.29+press*.72;
    g.brx=6.93+reach*1.11+press*.44;g.bry=5.31-reach*.82-press*.54;
    g.hx=16+f*(3.05+reach*2.35+inAir*.71+land*.4);
    g.hy=g.by-6.72-take*.79+inAir*.32+land*.86+press*.28;
    g.hrx=7.37;g.hry=6.11;
    const lag=Math.min(1,Math.max(0,(u-.025)/.81));
    g.trail=.14+(run?7.86:6.26)*Math.sin(lag*Math.PI)-press*.39;
    g.turnEar=take*.36-press*.88;g.tailMode='walk';
    g.hop={take,land,kick,inAir,press,hop,run};
  }

  function hopLegs(b,C,g,near) {
    const {bx,by,f}=g,{hop,take,land,kick,inAir,press,run}=g.hop;
    const far=near?0:1,fur=near?C.base:tint(C.base,.32,0),toe=C.paw||C.base;
    const boot=near?toe:tint(toe,.24,0);
    const ox=bx+f*(-3.14+far*1.92),oy=by+.33;
    const hip=ox+f*(.37+land*.56-kick*.48);
    const heel=ox+f*(-.56-kick*(run?5.25:4.29)+land*1.18);
    const ankle=27.74-far-kick*1.81-inAir*.31;
    const foot=heel+f*(1.84-(4.55+take*.57)*kick+land*.4);
    jointLine(b,hip+f*.74,oy+1.25,heel,ankle,2.56,1.29,fur);
    jointLine(b,heel,ankle,foot,ankle,1.49,1.26,boot);
    ell(b,hip,oy,4.03-.46*far,4.39-.39*inAir,fur);
    ell(b,foot+f*.57,ankle+.06,1.79,1.24,boot);
    const root=bx+f*(4.34+far*1.82);
    const palm=root+f*(.89+inAir*(2.54+hop*2.57)+land*1.81+press*.46);
    const elbow=root+f*(inAir*.79-.64),elbowY=by+2.58-inAir*.48;
    const wristY=Math.min(27.98,28.15-2.51*inAir)-far*.82;
    jointLine(b,root,by,elbow,elbowY,1.93,1.54,fur);
    jointLine(b,elbow,elbowY,palm,wristY-.72,1.63,1.34,fur);
    ell(b,palm+f*.62,wristY-.34,2.06,1.19,boot);
    if(near&&b.fine){
      const q=b.fine;
      for(const [x,y] of [[foot+.52*f,ankle+.25],[palm+.65*f,wristY-.29]]){
        stitch(q,x-f*.75,y-.65,x+f*.41,y-.67,tint(C.light,.31,1));
        q.setOn(x*2+f,y*2+1,tint(boot,.36,0));
      }
    }
  }

  function drawBound(b,C,g,near) {
    if(g.hop)return hopLegs(b,C,g,near);
    const {step:s,bx,by,f}=g;
    const v=near?0:1,fur=near?C.base:tint(C.base,.32,0);
    const foot=near?C.paw||C.base:tint(C.base,.36,0);
    const run=g.anim==='run'?1.22:1;
    // 膝向前，长后足蹬开，再由腹下收回。近侧腿盖在肚子前。
    const hip=bx+f*(-3.45+v*1.9),rear=hip+f*[1,.5,-2,-4,-2,1,3,2][s]*run;
    const ankleY=28-v-[0,0,0,5,4,2,1,0][s];
    const hipY=by+.6;
    ell(b,hip,hipY,4.3-v*.45,4.4,fur);
    for(let j=0;j<5;j++) {
      const a=j/4;
      rect(b,hip-1.5+(rear-hip)*a-f*Math.sin(a*Math.PI),hipY+1+(ankleY-hipY-1)*a,3,2,fur);
    }
    const spread=s===2||s===3?-1:1;
    rect(b,rear+f*spread*1.4-2,ankleY-1,5,2,foot);
    b.set(rear+f*spread*3,ankleY-1,near?C.light:C.dark);
    const shoulder=bx+f*(4.4+v*1.65);
    const wrist=shoulder+f*[0,-1,1,3,4,3,2,1][s]*run;
    const palm=28-v-[0,0,2,5,2,0,0,0][s];
    for(let y=Math.round(by+1);y<=palm;y++) {
      const a=(y-by-1)/Math.max(1,palm-by-1);
      rect(b,shoulder+(wrist-shoulder)*a-1.5,y,3,1,fur);
    }
    rect(b,wrist+f*.5-2,palm,4,1,foot);
    if(near)b.set(wrist+f,palm,C.light);
  }
  function drawLegs(b,C,g,near) {
    if(g.bound)return drawBound(b,C,g,near);
    if(g.pace&&!g.track)return boundLegs(b,C,g,near);
    const {bx,by,brx,f,hoof,heavy,long}=g;
    const base=near?C.base:tint(C.base,.39,0), shade=tint(base,.22,0);
    const toe=C.socks||C.paw||C.base, sole=near?toe:tint(toe,.39,0);
    const width=long?2:heavy?4:3, run=g.anim==='run';
    for (let end=0;end<2;end++) {
      const side=end?1:-1;
      const hipX=bx+f*(side*(brx-(end?2.6:3.2))+(near?-1.15:1.35));
      const phase=(g.step+(near?0:4)+(end?(g.gallop?2:5):0))%8;
      const step=g.track?fieldFoot(g,near,!!end):null;
      const lift=step?step.lift:g.walk?clearance[phase]*(run?1.5:heavy?.72:1):0;
      const dx=step?step.dx-g.track.stretch*side:g.walk?stance[phase]*(run?1.5:1):0;
      const footY=Math.round((near?28:27)-lift);
      const extend=g.standStretch?(end?2.147:-.513)*g.standStretch.bend+(end?.61:-.095)*g.standStretch.low:0;
      const foot=hipX+f*(dx+side*.45+(near?-.3:.6)+extend)-((g.padShift||0)*f);
      if(near&&end&&g.curious?.lift>.045){
        // 掌心由侧翻正，整个前臂连着肩。远爪在下层仍承重。
        const {lift,reach,bear,tilt}=g.curious;
        const y=27.29-lift*(bear?3.32:2.69)-reach*(bear?1.24:1.03)-tilt*.57*reach;
        const x=foot+f*(lift*(bear?3.71:4.43)+reach*(bear?3.14:4.64));
        const sx=hipX+f*.46,sy=by+.08;
        const elbowX=sx+(x-sx)*.368-f*.63,elbowY=sy+(y-sy)*.73+lift*1.56;
        const edge=tint(base,.57,0),lit=tint(base,.25,1),r=bear?2.11:1.8;
        jointLine(b,sx,sy,elbowX,elbowY,r+.49,r,edge);
        jointLine(b,elbowX,elbowY,x,y,r,r-.13,edge);
        jointLine(b,sx,sy-.13,elbowX,elbowY-.29,r+.36,r-.34,base);
        jointLine(b,elbowX,elbowY-.29,x,y-.26,r-.34,r-.51,base);
        const pad=bear?'#795653':'#c8786c';
        ell(b,x,y,r+.67,1.23+lift*1.331,edge);
        ell(b,x,y-.14,r+.36,.987+lift*1.216,sole);
        if(b.fine){
          stitch(b.fine,sx-f*1.13,sy+.133,elbowX+f*.65,elbowY-1.316,lit,base);
          stitch(b.fine,elbowX+f*.65,elbowY-1.316,x-f*.392,y-1.246,lit,base);
        }
        if(lift>.51){
          ell(b,x,y+.32,1.23,.943,pad);
          if(b.fine){
            const q=b.fine;
            ell(q,2*x,2*y+.489,2.01,1.49,pad);
            for(let j=-1;j<=1;j++)ell(q,2*x+j*2.287,2*y-2.36+Math.abs(j)*.8,1,.91,pad);
            q.setOn(2*x-.821,2*y,tint(pad,.41,1));
          }
        }
        continue;
      }

      const top=Math.round(by+(heavy?1:0)), length=Math.max(2,footY-top);
      const hinge=(end?1:-1)*(long?1.2:.7)+lift*(end?.4:-.48);
      const center=hipX+(foot-hipX)*.64+f*hinge;
      for (let j=0;j<length;j++) {
        const a=j/length, x=a<.6?hipX+(center-hipX)*a/.6:center+(foot-center)*(a-.6)/.4;
        const w=width+(a<.43&&!heavy?1:0)-(hoof&&!long&&a>.62?1:0);
        const l=Math.round(x-w/2);
        rect(b,l,top+j,w,1,base);
        b.set(l+w-1,top+j,shade);
        if (a<.34 && near) b.set(l,top+j,tint(C.base,.16,1));
        if (C.socks && a>.65) rect(b,l,top+j,w,1,C.socks);
      }
      const w=hoof?Math.min(width,3):width+1;
      const l=Math.round(foot+f*.5-w/2);
      rect(b,l,footY,w,1,sole);
      if (near) {
        b.set(f>0?l+w-1:l,footY,tint(sole,.25,1));
        if(!hoof)b.set(l+1,footY,tint(sole,.28,0));
      }
    }
  }

  // 精修：给身体和头加体积——朝上的一圈受光、朝下的一圈背光（左上来光）
  const tones=[];
  function tint(hex,k,t) {
    const bucket=(t?101:0)+Math.round(k*100);
    const colors=tones[bucket]||(tones[bucket]=new Map());
    let v=colors.get(hex);
    if(v)return v;
    const n=parseInt(hex.slice(1,7),16),target=t?0xfff8e4:0x3a2446;
    v='#'+[16,8,0].map(i=>{
      const c=(n>>i)&255;
      return Math.round(c+(((target>>i)&255)-c)*k).toString(16).padStart(2,'0');
    }).join('');
    if(colors.size>2048)colors.clear();
    colors.set(hex,v);
    return v;
  }
  const lightTable=new Map();
  function volume(b) {
    if(b.fine)volume(b.fine);
    // 此处只读邻格的透明度，没有填空或擦除。原地上色可省去每只伙伴每帧的一份缓冲。
    const {d,w}=b,step=w*2;
    let i=0;
    for(let y=0;y<b.h;y++)for(let x=0;x<w;x++,i++) {
      const v=d[i];
      if(!v||v[0]!=='#'||v.length!==7)continue;
      const lf=x>0&&d[i-1],rt=x+1<w&&d[i+1];
      const up=!d[i-w]||(!lf&&!d[i-step])?1:!d[i-step]||!lf?2:0;
      const dn=!d[i+w]||(!rt&&!d[i+step])?3:!rt||!d[i+step]?6:x+2>=w||!d[i+step+2]?9:0;
      const key=up+dn;
      if(!key)continue;
      let colors=lightTable.get(v);
      if(!colors) {
        if(lightTable.size>2048)lightTable.clear();
        lightTable.set(v,colors=new Array(12));
      }
      if(!colors[key]) {
        let tone=up?tint(v,up===1?.34:.16,1):v;
        if(dn)tone=tint(tone,dn===3?.3:dn===6?.15:.08,0);
        colors[key]=tone;
      }
      d[i]=colors[key];
    }
  }

  function drawWhiskers(b, g, col) {
    const y = Math.round(g.hy + 2.7),fine=b.fine;
    if(fine)b.fine=null;
    for (const s of [-1,1]) {
      const x=Math.round(g.hx+s*(g.hrx-.7));
      const heldUp=g.hello?.side===s&&g.hello.y<21.5&&g.hello.amount>.33;
      for(let i=0;i<3;i++)b.set(x+i*s,y-(heldUp&&i===2?1:0),col);
      b.set(x-s,y+2,col); b.set(x,y+2,col);
      if(!heldUp)b.set(x+s,y+3,col);
      if(fine) {
        // 胡须从腮内生出，尖端略往上挑。下须短些，避开胸口。
        const sx=Math.round(2*(g.hx+s*(g.hrx-2))-.5),sy=2*y+1;
        for(let i=0;i<9;i++)fine.set(sx+s*i,sy-(i>5?1:0),i<2?tint(col,.23,1):col);
        for(let i=0;i<(heldUp?4:7);i++)fine.set(sx+s*i,sy+(heldUp?2:3)+(i>2?1:0)+(i>5?1:0),col);
      }
    }
    if(fine)b.fine=fine;
  }

  function drawCoat(b, sp, C, g) {
    const { hx, hy, hrx, hry, bx, by, brx, bry, f } = g;
    const pat = C.pattern || 'solid';
    const fx = hx + f * 0.8;
    if (sp === 'cat') {
      if (pat === 'tabby' || pat === 'mackerel') {
        const d = C.dark;
        // 额头 M 纹
        const top = Math.round(hy - hry + 1.2);
        b.setOn(fx - 2, top, d); b.setOn(fx - 2, top + 1, d);
        b.setOn(fx, top, d); b.setOn(fx, top + 1, d); b.setOn(fx, top + 2, d);
        b.setOn(fx + 2, top, d); b.setOn(fx + 2, top + 1, d);
        // 脸颊横纹
        for (const s of [-1, 1]) {
          const cx = Math.round(hx + s * (hrx - 1.2));
          b.setOn(cx, hy + 0.5, d); b.setOn(cx - s, hy + 0.5, d);
          b.setOn(cx, hy - 1.5, d);
        }
        // 身体横纹
        if (!g.lie) {
          for (let k = 0; k < 3; k++) {
            const yy = Math.round(by - bry + 2.2 + k * 2.2);
            for (const s of [-1, 1]) {
              const ex = Math.round(bx + s * (brx - 0.6));
              b.setOn(ex, yy, d); b.setOn(ex - s, yy, d); if (k === 1) b.setOn(ex - 2 * s, yy, d);
            }
          }
        } else {
          for (let k = -3; k <= 3; k += 2) { const xx = Math.round(bx + k * 1.6); b.setOn(xx, by - bry + 1, d); b.setOn(xx, by - bry + 2, d); }
        }
        if (pat === 'mackerel') {
          // 白围兜 + 白嘴套
          poly(b, [[fx - 3.6, hy + 2.6], [fx + 3.6, hy + 2.6], [fx, hy + 9]], C.light, true);
          ell(b, fx, hy + 3.4, 3.4, 2.1, C.light, true);
          ell(b, bx + f * 0.4, by + 1, brx - 3, bry - 2.2, C.light, true);
        } else {
          ell(b, fx, hy + 3.4, 3.2, 2, C.light, true);
          ell(b, bx + f * 0.4, by + 1.4, brx - 3.4, bry - 2.6, C.light, true);
        }
      } else if (pat === 'point') {
        // 暹罗：脸部重点色
        ell(b, fx, hy + 1.6, 4.6, 3.8, '#a38170', true);
        ell(b, fx, hy + 2.2, 3.4, 2.8, C.dark, true);
      } else if (pat === 'tux') {
        poly(b, [[fx - 2.2, hy - 3], [fx + 2.2, hy - 3], [fx + 4.2, hy + 6], [fx - 4.2, hy + 6]], C.light, true);
        ell(b, bx + f * 0.4, by + 0.6, brx - 2.6, bry - 1.4, C.light, true);
      } else if (pat === 'solid') {
        ell(b, bx + f * 0.4, by + 1.4, brx - 3.4, bry - 2.6, C.light, true);
      }
    } else if (sp === 'dog') {
      if (pat === 'urajiro') {
        // 柴犬的“里白”：白脸颊、白嘴套、白胸
        ell(b, fx - 3.6, hy + 2.6, 3, 2.2, C.light, true);
        ell(b, fx + 3.6, hy + 2.6, 3, 2.2, C.light, true);
        ell(b, fx, hy + 3.2, 3.2, 2.4, C.light, true);
        if (C.brows) { b.setOn(fx - 4, hy - 3.2, C.brows); b.setOn(fx - 3, hy - 3.2, C.brows); b.setOn(fx + 3, hy - 3.2, C.brows); b.setOn(fx + 4, hy - 3.2, C.brows); }
      } else ell(b, fx, hy + 3.2, 3.2, 2.2, C.light, true);
      ell(b, bx + f * 0.4, by + 0.8, brx - 2.6, bry - 1.6, C.light, true);
    } else if (sp === 'fox') {
      poly(b, [[fx - 5, hy + 0.5], [fx + 5, hy + 0.5], [fx + 1.5, hy + 6.5], [fx - 1.5, hy + 6.5]], C.light, true);
      ell(b, bx + f * 0.4, by + 0.4, brx - 3, bry - 1.4, C.light, true);
    } else if (sp === 'rabbit') {
      if (pat === 'dutch') {
        poly(b, [[fx - 1.2, hy - 6], [fx + 1.2, hy - 6], [fx + 4, hy + 7], [fx - 4, hy + 7]], C.light, true);
        ell(b, bx, by + 0.4, brx + 1, bry - 1.6, C.light, true);
        ell(b, bx, by + 2.4, brx + 1, 2.6, C.light, true);
      } else if (pat === 'bib') {
        ell(b, fx, hy + 3, 3.4, 2.4, C.light, true);
        ell(b, bx + f * 0.4, by + 1, brx - 2.8, bry - 1.8, C.light, true);
      } else {
        ell(b, bx + f * 0.4, by + 1.4, brx - 3.4, bry - 2.6, C.light, true);
      }
    } else if (sp === 'pig') {
      ell(b, bx + f * 0.4, by + 1.2, brx - 3, bry - 2.2, C.light, true);
      if (pat === 'spots') { ell(b, hx - 4.5, hy - 3, 2.4, 2, C.dark, true); ell(b, bx + 3, by - 1.5, 2.4, 1.8, C.dark, true); ell(b, bx - 4, by + 1, 1.6, 1.4, C.dark, true); }
    } else if (sp === 'capybara') {
      ell(b,bx+f*.4,by+2,brx-3,bry-3,C.light,true);
      for(let i=0;i<5;i++) {
        const x=bx-f*(brx-2-i*1.7), y=by-bry+1.3+(i%3);
        b.setOn(x,y,C.light); b.setOn(x-f,y+1,C.light);
        b.setOn(x-2*f,y+2,tint(C.base,.17,0));
      }
    } else if (sp === 'dragon') {
      ell(b,bx+f*.4,by+.8,brx-2.9,bry-1.4,C.light,true);
      for(let i=0;i<3;i++) {
        const cy=by-.6+i*2.3;
        rect(b,bx-1,cy,3,1,C.inner,true);
        for(const s of [-1,1])b.setOn(bx+s*2,cy-.86,C.inner);
      }
      for(const s of [-1,1]){
        const x=hx+s*2;
        b.setOn(x,hy-3.8,C.dark);b.setOn(x+s,hy-4.65,C.dark);
        b.setOn(x+s*3.6,hy+1.95,C.light);b.setOn(x+s*2.3,hy+2.9,C.inner);
        if(b.fine)for(let i=0;i<3;i++){
          const u=bx+s*(brx-1.65-i%2*.47),v=by-.8+1.71*i;
          stitch(b.fine,u-.72*s,v,u,v+.68,tint(C.base,.54,1),C.base);
          stitch(b.fine,u,v+.68,u+.71*s,v,C.dark,C.base);
        }
      }
      ell(b,hx,hy-5.1,1.3,1.4,C.light,true); b.setOn(hx,hy-4,C.inner);
    }
  }

  function buried(b) {
    const r=b.res||1,o = shift(b, 0, 13*r);
    for (let y = 29*r; y < o.h-o.ty; y++) for (let x = -o.inset; x < o.w-o.inset; x++) o.set(x, y, null);
    return o;
  }

  // 悬空时肩膀还在下巴下。腰跟随手势，脚爪比腰再晚一点摆过去。
  function carryPose(g,p) {
    const tall=g.long, heavy=g.heavy;
    const st=p.stretch??.18;
    const short=p.species==='hippo'||p.species==='pig'||p.species==='capybara';
    const pull=heavy?.48:tall?.66:1;
    g.bx=16+g.swing*(heavy?.48:.62);
    g.brx+=(heavy?.8:tall?-.5:.15)+st*.25;
    g.bry+=(short?.55:.92)-st*(9-4.6*pull);
    g.by=13.25+g.bry+(g.hy>12?1.3:0);
    g.strain=p.struggle?Math.sin(g.t*13):0;
    g.dangle=true;
  }
  function suspendedFeet(b,C,g,sp){
    const {bx,by,brx,bry,hoof,heavy,dangle}=g, hare=sp==='rabbit';
    const claw=hoof?(C.hoof||C.dark||C.paw):C.paw||C.light;
    const toe=tint(claw,.32,0), up=tint(C.light,.22,1);
    const w=heavy?2.25:hoof?1.35:1.8;
    const hip=by+bry-(hare?1.75:1.3);
    for(const d of [-1,1]){
      const beat=d*(g.strain||0);
      const kick=dangle?Math.round(g.swing*(heavy?.25:.48))+(beat>0?d:0):g.anim==='fall'?d*2:d*1.1;
      const root=bx+d*(brx*.49), knee=hip-.95-1.4*beat;
      const heel=Math.round(root+kick);
      const y=dangle?Math.round(knee+(heavy?2.9:hare?4.8:4.1)):g.anim==='fall'?28:27;
      ell(b,root,hip-1,w+.7,2.35,C.base);
      for(let k=0;k<3;k++) {
        const t=k/2;
        ell(b,root+kick*t,knee+(y-knee)*t,w,1.5,C.base);
      }
      ell(b,heel,y,w+(hare?.67:.3),hare?1.85:1.32,claw);
      if(hoof) {
        rect(b,heel-1,y,3,2,claw);b.set(heel,y+1,toe);
      } else {
        b.set(heel+d,y,up);b.set(heel,y+1,toe);
        if(hare)b.set(heel,y,C.inner||C.nose);
      }
    }
  }
  // 胸口花纹之后再画前爪。跃起时往胸前收，落下时伸出去接地，悬空时自然下垂。
  function suspendedHands(b,C,g,sp){
    const {bx,by,brx,hoof,heavy}=g, hare=sp==='rabbit', swing=g.swing||0;
    const pad=hoof?(C.hoof||C.dark||C.paw):sp==='fox'?C.socks||C.dark:C.paw||C.light;
    const rim=tint(C.base,.66,0), top=tint(pad,.46,1), toe=tint(pad,.39,0);
    const jump=g.anim==='jump', fall=g.anim==='fall', width=heavy?2.2:hoof?1.35:1.75;
    for(const d of [-1,1]){
      const elbow=bx+d*(brx-(jump?1:.35))+swing*.21;
      const lift=d*(g.strain||0)*1.4-d*swing*.36;
      const shoulder=Math.round(Math.max(g.hy+g.hry+.2,by-1.5));
      const tuck=fall?-1.6:jump?3.6:hare?3:hoof?1:2.6;
      const wrist=Math.round(bx+d*(brx-tuck)+swing*.35);
      const bend=Math.round(shoulder+(jump?1.5:hoof?4.4:hare?2.7:3.5)+lift);
      ell(b,elbow,shoulder+1,width+.7,2.22,rim);
      ell(b,(elbow+wrist)/2,(shoulder+bend)*.5,width+.8,2.45,rim);
      ell(b,wrist,bend,width+.82,2.05,rim);
      ell(b,elbow,shoulder+.56,width,2.2,C.base);
      ell(b,(elbow+wrist)/2,(shoulder+bend)*.5,width,1.85,C.base);
      ell(b,wrist,bend-.22,width,1.46,pad);
      b.set(wrist-d,bend-1,top);
      b.set(wrist+d,bend,toe);
      if(hoof)b.set(wrist,bend+1,toe);
      else if(sp==='cat'||sp==='dog'||sp==='fox'||hare)b.set(wrist,bend,C.inner||C.nose||top);
    }
  }

  // 内部花纹以小簇落色。坐标沿用关节的逻辑单位，收笔只占细网格的一点。
  function stitch(b,x,y,z,w,col,mask) {
    const dx=(z-x)*2,dy=(w-y)*2;
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
    for(let i=0;i<=n;i++){
      const u=Math.floor(x*2+dx*i/n),v=Math.floor(y*2+dy*i/n);
      if(mask?b.get(u,v)===mask:b.get(u,v))b.set(u,v,col);
    }
  }
  // 细格毛流跟随身体关节。只在原有毛色内部落笔，不覆盖眼睛、贴身花纹或背景。
  function coatThreads(fine,C,g,id) {
    const {hx,hy,hrx,hry,bx,by,brx,bry,f}=g;
    const light=tint(C.base,.43,1),mid=tint(C.base,.22,1),shade=tint(C.base,.19,0);
    const stroke=(x,y,dx,dy,col,mask=C.base)=>stitch(fine,x,y,x+dx,y+dy,col,mask);
    const back=(dy,level=C.base)=>{
      const x=bx-f*(brx-3.1),y=by-bry+dy;
      stroke(x,y,f*1.4,-.54,tint(level,.46,1),level);
      stroke(x-f*.84,y+1.12,f*.63,-.44,tint(level,.28,1),level);
      stroke(x+f*2.41,y-.69,f*.67,.18,tint(level,.39,1),level);
    };
    const tufts=(x,y,d,c=C.base)=>{
      stroke(x,y,.51*d,1.29,tint(c,.19,0),c);
      stroke(x+d*.56,y+1.12,.59*d,-.71,tint(c,.32,1),c);
      stroke(x+d*1.78,y-.12,.58*d,.72,tint(c,.38,1),c);
    };
    switch(id) {
      case 'cat':case 'dog':case 'rabbit':case 'arctichare':case 'arcticfox':case 'fox':case 'fennec':
        if(!g.lie) {
          for(const d of [-1,1]){
            const x=hx+d*(hrx-1.47);
            stroke(x,hy-1.35,-.9*d,.48,mid);
            stroke(x+d*.55,hy+.12,-.72*d,.38,light);
            if(id.includes('fox')||id==='fennec')tufts(x-d*1.19,hy+2.21,d,C.light);
          }
        }
        if(g.stand)back(1.31);
        if(id==='arctichare'||id==='rabbit')tufts(bx-1.1*f,by+.62,f,C.light);
        break;
      case 'cow':case 'antelope':case 'deer':case 'pig':case 'hippo':
        back(1.32);
        for(const d of [-1,1]) {
          const x=hx+d*(hrx-1.68),v=hy+2.34;
          if(id==='cow'||id==='pig'||id==='hippo'){
            stroke(x,v,d*.86,.1,tint(C.inner||C.base,.33,1));
            stroke(x-d*.74,v+.62,d*.48,.19,mid);
          }else{
            stroke(x,hy+.6,-d*1.3,.83,light);
            stroke(x,hy+1.74,-d*.67,.4,mid);
          }
        }
        if(id==='hippo')stroke(bx-f*(brx-3.9),by+.62,2.4*f,-.61,light);
        if(id==='pig')stroke(bx-f*1.7,by+2.32,f*1.46,.36,tint(C.light,.19,0),C.light);
        if(id==='antelope')stroke(bx-3.46*f,by-.23,4.54*f,-.41,shade);
        break;
      case 'capybara':case 'brownbear':case 'polarbear':case 'yak':
        if(id!=='capybara')back(1.42);
        if(id==='yak'){
          for(let k=0;k<7;k++){
            const x=bx+f*(.8+k*1.94-brx),y=by+bry-(k%2?3.82:2.7);
            stroke(x,y,.18*f,2.91,tint(C.base,.12,1));
            stroke(x+.56*f,y+.81,-.64*f,2.91,tint(C.base,.39,0));
          }
        }else{
          tufts(bx-f*(brx-2.4),by-1.6,f);
          tufts(bx-f*2.88,by+1.15,f,id==='polarbear'?C.light:C.base);
          tufts(bx+f*(brx-4.35),by+1.54,f);
        }
        break;
      case 'lion':case 'tiger':case 'snowleopard':
        if(id==='lion'){
          back(1.42);
          tufts(bx-f*(brx-2.9),by-.18,f);
        }
        for(const d of [-1,1]){
          const u=hx+f*.54+3*d,v=hy+3.1;
          stroke(u,v,.82*d,.11,tint(C.light,.31,0),C.light);
          stroke(u+d*.37,v+.75,1.37*d,.4,tint(C.light,.24,0),C.light);
        }
        break;
      case 'meerkat':case 'otter':case 'monkey':
        for(const d of [-1,1]) {
          const x=hx+d*(hrx-1.98);
          stroke(x,hy+.44,.67*d,.52,mid);
          stroke(x,hy+1.5,-.71*d,.4,light);
          tufts(bx-1.51*d,by+1.89,d,C.light);
        }
        break;
      case 'dragon':
        for(const d of [-1,1]) {
          const x=hx+d*4.5,y=hy-hry+1.51;
          stroke(x,y,.8*d,.54,light);stroke(x+.8*d,y+.54,.53*d,-.74,shade);
        }
    }
  }
  function drawTail(b, sp, C, g) {
    const { f, t, bx, by, brx, bry, tailMode } = g;
    const side = -f;
    const w = Math.sin(t * g.wag) + (g.sway || 0);
    const tc = C.pattern === 'point' ? C.dark : C.base;
    if (sp === 'cat') {
      if (tailMode === 'lie') { ell(b, bx + side * 4, by + 3.2, 7.5, 1.4, tc); ell(b, bx - side * 3.5, by + 3.4, 2.5, 1.3, tc); return; }
      if (g.dangle) {
        // 拎起时尾根在后腰，尖端卷回。环纹沿弧线走，留开脚掌。
        const striped=C.pattern==='tabby'||C.pattern==='mackerel', bend=g.swing*.84+w;
        for(let i=0;i<=10;i++){
          const a=i/10;
          const x=bx+side*(brx-1+6*Math.sin(a*2.43))+bend*a;
          const y=by+bry-3.7+9*a-1.4*a*a;
          const c=striped&&(i===4||i===8)?C.dark:i>=9&&C.pattern==='tux'?C.light:tc;
          ell(b,x,y,1.5,1.23,c);
          if(i>4)b.setOn(x+side*.7,y-.45,tint(c,.22,1));
        }
        return;
      }
      if (tailMode === 'hang') { rect(b, Math.round(bx + side * 1.5 + w), Math.round(by + bry - 1), 2, 6, tc); return; }
      const raw= (g.pace?g.tailBeat*.77:Math.sin(t*g.wag-.7)) + (g.sway||0)*.35;
      const stand = g.stand && tailMode==='walk';
      const settle=1-(g.sitWeight||0);
      const lift=g.bow?3.43*g.bow.reach+1.4*g.bow.lift:tailMode==='up' ? 3 : 0;
      const root=bx+side*(brx-1), baseY=by+(stand||g.sitWeight!=null?.9*settle+(bry-1.4)*(1-settle):bry-1.4);
      const hook=g.rub||(g.pace?1.02+.74*Math.sin(g.cycle*6.283-2.47):Math.round(1.25*Math.sin(t*g.wag-1.6)));
      const bands=b.fine&&(C.pattern==='tabby'||C.pattern==='mackerel')?[]:null;
      // 近根先发力，末梢再弯。坐着环到一侧，追逐时尾巴伸平保持平衡。
      for(let i=0;i<=10;i++){
        const a=i/10, k=Math.max(0,(a-.38)/.62);
        const pace=g.pace&&stand, sprint=pace&&g.anim==='run';
        let x=Math.max(-.85,Math.min(32.85,root+side*(sprint ? (7.58-g.reach)*a :
          (pace?5.41:stand?6.6:6.4)*Math.sin(a*(pace?2.83:stand?1.98:2.38))-hook*k*k)));
        let y=baseY-(stand?(g.anim==='run'?3.77:pace?10.77:7)*a:(6+lift)*k*k)+raw*a+.5*raw*k+
          (pace?(Math.sin(g.cycle*6.283-2.4)*a*a*.79+g.shoulder*(1-a)*-.42+(sprint?1.82*Math.sin(a*Math.PI):0)):0);
        if(g.sitWeight){
          const lag=ease(Math.max(0,g.sitWeight-.11*a)/(.99-.11*a));
          const restX=root+side*(6.4*Math.sin(a*2.38)-Math.round(1.25*Math.sin(t*1.6-1.6))*k*k);
          x+=(restX-x)*lag;
          y+=(baseY-6*k*k+(Math.sin(t*1.6-.7)+(g.sway||0)*.35)*(a+.5*k)-y)*lag;
        }
        const ring=i===3||i===7;
        const color=ring&&(C.pattern==='tabby'||C.pattern==='mackerel') ? C.dark : i===10&&C.pattern==='tux' ? C.light : tc;
        ell(b,x,y,1.4,i===10?1.4:1.6,color);
        if(bands)bands.push([x,y]);
        if(ring) {
          b.setOn(x-.5,y-.8,tint(color,.22,1));
          if(color===C.dark)b.setOn(x+side-.5,y-.4,color);
        }
      }
      // 先连成完整尾巴，再顺弧面的法线绕两圈。避免后一节把前一圈完全盖住。
      if(bands)for(const i of [3,7]){
        const [x,y]=bands[i],[xa,ya]=bands[i-1],[xb,yb]=bands[i+1];
        const len=Math.hypot(xb-xa,yb-ya)||1,dx=(xb-xa)/len,dy=(yb-ya)/len;
        for(const off of [-.28,.13,.5]){
          const u=x+off*dx,v=y+off*dy;
          stitch(b.fine,u+dy*1.26,v-dx*1.26,u-dy*1.26,v+dx*1.26,off<0?tint(C.dark,.21,1):C.dark);
        }
      }
    } else if (sp === 'dog') {
      const tx = bx + side * (brx - 0.5);
      const roll=g.pace?g.tailBeat+(w-g.tailBeat)*(g.sitWeight||0):w;
      const cx=tx+side*(2.1+roll*.61),cy=by-2.8+roll*1.02;
      ell(b,tx+side,by,2.7,2.6,C.base); ell(b,cx,cy,3.5,3.6,C.base);
      ell(b,cx,cy+.15,2.2,2.3,C.light); ell(b,cx+side*.7,cy+.65,1.55,1.4,C.dark);
      b.set(cx,cy+1,C.base);
      if(b.fine){
        const x=cx+side*.5,y=cy+.4;
        for(let j=0;j<11;j++){
          const a=2.3+j*.36,r=.4+.16*j;
          b.fine.setOn(Math.floor(2*(x+side*r*Math.cos(a))),Math.floor(2*(y+r*Math.sin(a))),C.light);
        }
        stitch(b.fine,cx-1.4,cy-2.1,cx,cy-2.6,tint(C.base,.54,1));
      }
    } else if (sp === 'rabbit') {
      if(g.bound)ell(b,bx+side*(brx+1),by-1.6+g.roll*.5,2.5,2.25,C.light);
      else ell(b, bx + side * (brx - 0.2), by + bry - 2.4, 2.3, 2.1, C.light);
    } else if (sp === 'pig') {
      const tx=bx+side*(brx-.65),ty=by-1+Math.round(w*.68);
      const turn=g.flop!=null?[[0,1],[1,1],[2,1],[2,0],[3,0],[4,0],[4,-1],[4,-2],[4,-3],[3,-3],[2,-3],[1,-3],[1,-2],[1,-1],[2,-1]]:
        [[0,1],[1,1],[2,0],[3,0],[4,-1],[4,-2],[3,-3],[2,-3],[1,-2],[2,-1]];
      for(const [dx,dy] of turn) {
        b.set(tx+side*dx,ty+dy,dy===-1?C.inner:C.base);
      }
    } else if (sp === 'fox') {
      if (tailMode === 'lie') { ell(b, bx + side * 3, by + 2.6, 8.5, 2.4, C.base); ell(b, bx - side * 5.5, by + 2.6, 2, 1.8, C.light); return; }
      if(g.dangle) {
        const x=bx+side*(brx+1), y=by+2, tip=x+side*3.4+g.swing*.72+w;
        ell(b,x,y,3.36,3.7,C.base);
        ell(b,(x+tip)*.5,y+3.7,3.13,4.2,C.base);
        ell(b,tip,y+6.75,2.1,2.5,C.light);
        b.setOn(tip-side,y+5,C.light);b.setOn(tip,y+4,C.light);
        return;
      }
      if (tailMode === 'hang') { ell(b, bx + side * 2 + w, by + bry + 1, 2.6, 4, C.base); ell(b, bx + side * 2 + w, by + bry + 4, 1.6, 1.4, C.light); return; }
      if(g.pace&&!(g.sitWeight>.988)) {
        const run=g.anim==='run',root=bx+side*(brx-2.12),a=g.cycle*6.28;
        // 臀先坐稳，蓬尾再收成扇形。白尖沿着同一条弧线抬起。
        const sit=g.sitWeight||0;
        const plume=bx+side*(brx+1.2)+w*.7;
        for(let i=0;i<=9;i++){
          const k=i/9,lag=ease(Math.max(0,sit-.16*k)/(1-.16*k));
          const x=root+side*((run?6.81:5.91)-g.reach*.91)*Math.sin(k*1.52);
          const y=by-.13+(run?-3.65:-7.42)*k+Math.sin(k*Math.PI)*(run?1.31:.87)+Math.sin(a-1.1-1.56*k)*1.35*k;
          const r=2.14+1.41*Math.sin(k*Math.PI)-1.1*k*k;
          const tip=i>=7, width=tip?2.4:3.58*Math.sqrt(Math.max(.12,1-Math.pow((5.42-9.79*k)/5.8,2)));
          const high=by+(tip?-7.1+(9-i)*.75:3.02-9.79*k);
          ell(b,x+(plume+w*.1*k-x)*lag,y+(high-y)*lag,r+(width-r)*lag,r*1.12+((tip?1.92:1.38)-r*1.12)*lag,tip?C.light:C.base);
        }
        return;
      }
      const tx = bx + side * (brx + 1.2), tip = tx + w * .8;
      ell(b, tx + w * 0.7, by - 2.4, 3.6, 5.8, C.base);
      ell(b, tip, by - 7.2, 2.4, 1.9, C.light);
      for (const s of [-1,1]) {
        b.setOn(tip+s,by-5.7,C.light);b.setOn(tip+s,by-4.8,C.light);
      }
      b.setOn(tip+side*2,by-3,tint(C.base,.38,1));
      b.setOn(tip+side,by-2,tint(C.base,.25,1));
      if(b.fine){
        for(const d of [-1,1]){
          stitch(b.fine,tip+d*1.74,by-6.36,tip+d*1.4,by-4.48,C.light);
          stitch(b.fine,tip+d*2.35,by-4.98,tip+d*1.9,by-3.68,tint(C.light,.14,0));
          stitch(b.fine,tip+d*2.9,by-2.2,tip+d*2.7,by-.75,tint(C.base,.28,1));
        }
      }
    } else if (sp === 'dragon') {
      const tx = bx + side * (brx - 1);
      const a=by+2+w*.6;
      jointLine(b,tx-side*.63,by+.8,tx+side*4.54,a,2.27,1.15,C.base);
      jointLine(b,tx+side*4.18,a-.13,tx+side*6.81,a-.97,1.24,1.01,C.inner);
      poly(b,[[tx+side*4.7,a-.17],[tx+side*8.1,by-.77+w],[tx+side*6.76,a+1.371]],C.inner);
      if(b.fine){
        stitch(b.fine,tx+side*.55,by+.06,tx+side*4.18,a-.58,tint(C.base,.35,1),C.base);
        stitch(b.fine,tx+side*5.86,a-.79,tx+side*7.36,a-1.89,tint(C.inner,.51,1),C.inner);
      }
    }
  }

  function foldedRabbit(fine,C,g,polar) {
    // 远耳仍略翘。近耳从脸侧向后压下，耳尖分开，即使缩成桌面尺寸也有两段轮廓。
    const {hx:x,hy:y,f}=g;
    const X=a=>2*(x-f*a);
    for(const far of [true,false]){
      const length=far?(polar?12.12:11.45):(polar?14.1:13.64);
      const r=far?1.76:1.68;
      const Y=a=>y-(far?5.67:3.74)-(far?2.98:1.17)*a-(g.lie?.18:.47)*Math.sin(Math.PI*a);
      for(let j=0;j<12;j++){
        const a=j/11,t=4+(length-5.38)*a;
        ell(fine,X(t),2*Y(a),3.35,2*r*(1-.13*a*a),C.base);
      }
      for(let j=0;j<7;j++){
        const a=.27+j*.113,t=4+(length-5.38)*a;
        const c=polar?C.dark:C.inner;
        ell(fine,X(t),2*Y(a),1.96,1.57,j<5?c:tint(c,.31,1),true);
        fine.setOn(X(t),2*Y(a)-2.37,tint(C.light,.15,0));
        fine.setOn(X(t),2*Y(a)+1.62,tint(c,.26,0));
      }
      if(polar)ell(fine,X(length-1.59),2*Y(.993),3.34,2.55,C.inner,true);
    }
  }

  function drawEars(b, sp, C, g, p) {
    const { hx, hy, hrx, t, f } = g;
    const mode = g.ear;
    // 耳尖先听到动静，随后放松。每一轮只动一下，避免原来连续十多次颤耳。
    const twitch = g.listen===-1 ? 1 : 0;
    const down = mode === 'down', back = mode === 'back', relax = mode === 'relax';
    const ec = C.pattern === 'point' ? C.dark : C.base;
    if (sp === 'cat' || sp === 'fox' || sp === 'dog') {
      const big = sp === 'fox' ? 2.6 : sp === 'dog' ? -.25 : .2;
      const narrow = sp === 'dog' ? 1 : 0;
      const tipY = hy - 10.6 - big + (down ? 4.5 : back ? 2.2 : relax ? 1.2 : 0);
      const spread = down ? 3.5 : back ? 2 : g.rub ? 1.2 : 0;
      const L = [[hx - hrx + 0.4, hy - 1.8], [hx - hrx + 2.2 - spread + narrow, tipY + twitch], [hx - 2.2 + narrow, hy - 5.8]];
      const R = [[hx + hrx - 0.4, hy - 1.8], [hx + hrx - 2.2 + spread - narrow, tipY], [hx + 2.2 - narrow, hy - 5.8]];
      if(g.pace){
        for(const [tip,d] of [[L[1],-1],[R[1],1]]){
          tip[0]-=f*((back?1.24:.29)+g.dragEar*.67);
          tip[1]+=.56*g.dragEar+(d===f?.29:0);
        }
      }
      if(g.listen) {
        const side=g.listen<0?L:R;
        side[1][0]+=g.listen*(g.rub?2:1); side[1][1]+=g.rub?2:1;
      }
      poly(b, L, ec); poly(b, R, ec);
      const il = [[hx - hrx + 2.6, hy - 4.4], [hx - hrx + 2.6 - spread + narrow, tipY + 2.6 + twitch], [hx - 3.8, hy - 5.6]];
      const ir = [[hx + hrx - 2.6, hy - 4.4], [hx + hrx - 2.6 + spread - narrow, tipY + 2.6], [hx + 3.8, hy - 5.6]];
      for(const d of [-1,1]) {
        const arc=d<0?L:R,inner=d<0?il:ir;
        inner[1]=[arc[1][0]-d*.45,arc[1][1]+1.7];
        inner[0][0]+=d;
        poly(b,inner,C.inner,true);
        if(!g.lie&&!down) {
          b.setOn(arc[1][0]-.5,arc[1][1]+1.8,tint(ec,.52,1));
          b.setOn(inner[0][0]-.5,hy-5,tint(C.inner,.42,0));
          if(b.fine) {
            const [ix,iy]=inner[1],x=inner[0][0]-.6*d,y=inner[0][1]-.19;
            stitch(b.fine,ix,iy+.95,x+d*.46,y-.18,tint(C.inner,.24,0),C.inner);
            stitch(b.fine,x,y,x-d*.6,y-1.65,tint(C.light,.05,0));
            stitch(b.fine,x-d*.72,y+.2,x-d*1.37,y-.88,tint(C.light,.12,0));
          }
        }
      }
      if (sp === 'fox') {
        rect(b, Math.round(hx - hrx + 2.2 - spread) - 1, Math.round(tipY + twitch), 2, 2, C.socks, true);
        rect(b, Math.round(hx + hrx - 2.2 + spread) - 1, Math.round(tipY), 2, 2, C.socks, true);
      }
    } else if (sp === 'rabbit') {
      const ic = C.inner;
      if (relax || g.lie) {
        ell(b, hx - f * 7.5, hy - 3.6, 5.6, 1.9, C.base); ell(b, hx - f * 8, hy - 3.6, 3.8, 0.7, ic);
        ell(b, hx - f * 6.4, hy - 5.6, 5.0, 1.8, C.base);
        return;
      }
      if (down) {
        ell(b, hx - hrx + 0.5, hy - 1, 2, 5.2, C.base);
        ell(b, hx + hrx - 0.5, hy - 1, 2, 5.2, C.base);
        return;
      }
      const sway = Math.round(Math.sin(t * 1.3) * 0.6);
      if(g.bound||g.fold>.014) {
        for(const d of [-1,1]){
          if(p.lop&&d===f) {
            const x=hx+d*6.42, y=hy-2.27, sw=Math.min(1,g.trail*.146);
            // 垂耳根部跟头走，耳梢落得更晚。
            jointLine(b,x,y-3.74,x+f*1.52,y-1.9,1.93,2.09,C.base);
            jointLine(b,x+f*1.52,y-1.9,x+f*(2.92-.45*sw),y+4.78-1.83*sw,2.09,1.89,C.base);
            jointLine(b,x+f*1.77,y-2.07,x+f*(3.03-.36*sw),y+4.19-1.83*sw,.81,.91,ic);
            continue;
          }
          const drift=g.trail+(d===f?0:1.2), bend=(g.turnEar||0)+drift*.23;
          if(g.bow){
            // 伸展时耳根跟头，远耳先起，近耳再回弹。朝后的耳尖仍分成两瓣。
            const k=g.fold, a=.057+k*(d===f?1.24:1.58), l=d===f?9.23+4.72*k:8.81+1.11*k;
            for(let i=0;i<12;i++){
              const u=i/11,dx=-Math.sin(a)*l*u+.72*Math.sin(3.14*u),dy=-Math.cos(a)*l*u;
              const x=hx+d*3.21+f*dx, y=hy-4.5+dy-(d===f?1.73*k:.11)-Math.sin(3.14*u)*k;
              ell(b,x,y,i>9?1.59:2.03,i>9?1.48:1.86,C.base);
            }
            for(let i=1;i<11;i++){
              const u=i/11,x=hx+d*3.21+f*(-Math.sin(a)*l*u+.72*Math.sin(3.14*u));
              const y=hy-4.5-Math.cos(a)*l*u-(d===f?1.73*k:.11)-Math.sin(3.14*u)*k;
              ell(b,x,y,.82,.84,ic,true);
            }
            continue;
          }
          const shape=(u)=>hx+d*(3.1+.72*u)-f*(drift*u-bend*Math.sin(u*Math.PI));
          for(let k=0;k<9;k++){
            const u=k/8,x=shape(u),y=hy-4.4-k+u*drift*.41;
            ell(b,x,y,k===8?1.45:1.85,1.45,C.base);
          }
          for(let k=1;k<8;k++) {
            const u=k/8, x=shape(u), y=hy-4.4-k+u*drift*.41;
            b.setOn(x-.5,y-.45,ic);
            if(b.fine){
              b.fine.setOn(x*2-1.85,y*2-1,tint(ic,.26,1));
              b.fine.setOn(x*2+.4,y*2,tint(ic,.22,0));
            }
          }
        }
        return;
      }
      const upright = p.lop ? -f : -1;
      ell(b, hx + upright*3.4, hy - 8.6 + twitch, 2.1, 4.9, C.base);
      const innerEar=(x,y)=>{
        ell(b,x,y,.8,3.5,ic);
        if(!b.fine)return;
        const pink=tint(ic,.22,0);
        stitch(b.fine,x+.55,y-2.2,x+.55,y+1.7,pink,ic);
        stitch(b.fine,x-.36,y+.9,x-.36,y+2.6,tint(ic,.5,1));
        stitch(b.fine,x-1.31,y-2.2,x-1.08,y-3.2,tint(C.base,.56,1));
      };
      innerEar(hx+upright*3.4,hy-8.2+twitch);
      if (p.lop) {
        // 垂耳：挂在脑袋外侧（以前画在头后面被挡住了，看起来像只有一只耳朵）
        const side = f >= 0 ? 1 : -1;
        ell(b, hx + side * (hrx + 0.6), hy - 0.6, 2.1, 5.2, C.base);
        ell(b, hx + side * (hrx + 0.6), hy - 0.2, 0.8, 3.6, ic);
      } else {
        ell(b, hx + 3.4 + sway * (back ? 1 : 0.5), hy - 8.6 + (back ? 1 : 0), 2.1, 4.9, C.base);
        innerEar(hx+3.4+sway*.5,hy-8.2);
      }
    } else if (sp === 'pig') {
      const dn = down || relax ? 2 : 0;
      poly(b, [[hx - hrx + 1, hy - 3.6], [hx - hrx - 1.6, hy - 9.6 + dn + twitch], [hx - 2.6, hy - 6.2]], C.base);
      poly(b, [[hx + hrx - 1, hy - 3.6], [hx + hrx + 1.6, hy - 9.6 + dn], [hx + 2.6, hy - 6.2]], C.base);
      poly(b, [[hx - hrx + 2.2, hy - 4.6], [hx - hrx - 0.4, hy - 8 + dn + twitch], [hx - 3.6, hy - 5.8]], C.inner);
      poly(b, [[hx + hrx - 2.2, hy - 4.6], [hx + hrx + 0.4, hy - 8 + dn], [hx + 3.6, hy - 5.8]], C.inner);
    } else if (sp === 'capybara') {
      const ey0 = hy - g.hry + 1.2;
      if(g.flop!=null)for(const s of [-1,1])ell(b,hx+s*(hrx-2.48),ey0+.89,1.17,1.07,C.base);
      ell(b, hx - hrx + 1.8, ey0 + twitch * 0.5, 1.6, 1.4, C.dark); ell(b, hx + hrx - 1.8, ey0, 1.6, 1.4, C.dark);
    } else if (sp === 'dragon') {
      for(const s of [-1,1]){
        const x=hx+s*3.39,y=hy-4.62;
        jointLine(b,x,y,x+s*1.61,y-2.71,1.71,1.16,C.light);
        jointLine(b,x+s*1.61,y-2.71,x+s*2.38,y-5.28,1.16,.742,C.light);
        if(b.fine){
          stitch(b.fine,x+s*.43,y-1.42,x+s*2.14,y-5,tint(C.light,.49,1),C.light);
          stitch(b.fine,x+s*1.57,y-1.63,x+s*2.68,y-4.33,tint(C.light,.3,0),C.light);
        }
      }
      ell(b, hx - hrx - 0.2, hy - 0.6, 1.6, 1.2, C.dark);
      ell(b, hx + hrx + 0.2, hy - 0.6, 1.6, 1.2, C.dark);
    }
  }

  // 刺猬沿地小跑，仓鼠的肩随前足点地。圆肚子上抬，让脚底离开腹毛的遮挡。
  function scurry(g,id) {
    const heavy=id==='porcupine'||id==='marmot';
    const scuttle=id==='hedgehog'||id==='porcupine',run=g.anim==='run';
    const bob=Math.cos(g.cycle*Math.PI*4-.7);
    g.shortLeg={heavy,scuttle,run,span:strideSpan(id,run),
      lift:(.52+.51*bob)*(run?1.57:.83)*(heavy?.72:1),
      lead:Math.sin(g.cycle*Math.PI*2-.96)*.45};
  }
  function scurryFeet(b,C,g) {
    const {run,heavy,scuttle,span}=g.shortLeg;
    for(let i=0;i<4;i++){
      const front=i%2,near=i>=2;
      const phase=(g.cycle+1+(near?0:.5)-front*(scuttle?.27:.37))%1;
      const hold=run?.44:.608, a=Math.max(0,(phase-hold)/(1-hold));
      const toe=(hold*.5-phase)*span+span*ease(a),lift=Math.sin(Math.PI*a)*(run?2.55:1.94);
      const leg=front?5.14:scuttle?-5.55:-4.76;
      const u=16+g.f*(leg+(near?-.83:.97)),x=u+g.f*toe;
      const y=28.42-(near?0:1.03)-lift;
      const pad=C.paw||C.inner, nail=tint(pad,.32,0);
      const fur=near?C.base:tint(C.base,.32,0);
      const ink=near?pad:nail;
      jointLine(b,u,23.7-g.shortLeg.lift,x-g.f*.61,y-.81,heavy?2.08:1.72,1.17,fur);
      ell(b,x,y-.52,heavy?2.1:1.86,1.28,ink);
      if(b.fine){
        b.fine.setOn(x*2+g.f,y*2-2,near?tint(pad,.35,1):pad);
        b.fine.setOn(x*2-g.f,y*2,nail);
      }
    }
  }

  function drawHamster(b, p, g) {
    const C = p.pal, f = g.f;
    const lie = g.anim === 'sleep' || g.anim === 'lie';
    const held = g.anim === 'held';
    let hx = 16 + f * 0.5;
    let bodyY = lie ? 23.5 : held ? 19 : 21.4, bodyRX = lie ? 10.4 : 9.6, bodyRY = lie ? 5.8 : held ? 8.6 : 7.6;
    let hy = lie ? 20 : held ? 11 : 14.2;
    const marmot=p.species==='marmot';
    // 土拨鼠直起上身放哨。含食时身体挨着地，头仍低过肩膀。
    if (marmot && !lie) {
      bodyY-=1.3; bodyRX-=2.3; bodyRY+=1.3;
      hy -= held ? .7 : g.anim==='eat' ? 1.2 : 3;
      if (g.anim==='idle' && g.t%9>6.5 && g.t%9<7.7) hy-=1;
    }
    if (held) { const st = p.stretch ?? 0.5; bodyRY += st * 4.5; bodyY += st * 4.5; }
    if (g.jsy) { const G0 = 29.5, T = (y) => G0 - (G0 - y) * g.jsy; bodyY = T(bodyY); hy = T(hy); bodyRY *= g.jsy; bodyRX *= g.jsx; hx += g.jsk * 0.8; }
    const rise=g.inhale*.58;
    bodyY-=rise;bodyRY+=rise;
    hx+=g.swayX*.82+g.roll*.6-(g.swing||0)*.48;
    hy+=g.dip*.65-rise-g.wash*.42;
    if(g.shortLeg){
      const {lift,lead,run}=g.shortLeg;
      bodyRY-=run?1.91:1.56;bodyRX+=run?1.27:.94;
      bodyY-=1.12+lift;
      hx+=f*(run?3.68:2.73);hy+=(run?2.84:2.15)-lift*.91+lead;
      if(!marmot)ell(b,16-f*(bodyRX-.09),bodyY-1.56,1.71,1.81,C.light);
      if(marmot)hy+=1.51;
      scurryFeet(b,C,g);
    }
    if(g.bow){
      const {low,press,reach,lift}=g.bow;
      bodyY+=low*(marmot?3.4:2.1)+1.05*press-.72*lift;
      bodyRX+=low*(marmot?3.1:.8)+1.06*press;bodyRY-=low*(marmot?3.1:1.8)+1.08*press-.77*lift;
      hx+=f*(1.83*reach+.41*lift);hy+=low*(marmot?8.7:5.8)+(marmot?3.84:2.28)*press-1.98*lift;
    }
    if(g.anim==='eat') hy+=.85+g.bite*.73;
    if(g.anim==='dance')hx+=g.fan*.63;
    if(g.flop){hx+=5.47*f*g.flop;hy+=2.06*g.flop;}
    const er = marmot ? 1.7 : g.ear === 'down' || lie ? 1.6 : 2.4;
    const earY = hy - (marmot?3.7:5.2);
    for (const d of [-1,1]) ell(b,hx+d*6,earY,er,er,marmot?C.dark:C.base);
    if (marmot && !lie) {
      const x=16-f*(bodyRX+1), y=bodyY+bodyRY-2;
      ell(b,x,y,3.8,1.7,C.dark);
      ell(b,16,bodyY+3,bodyRX+.75,bodyRY-3,C.base);
    }
    if(g.flop){
      bodyRY+=1.14*g.flop;bodyY=29.23-bodyRY;
      g.bx=16-f*3.67*g.flop;g.by=bodyY;g.brx=8.79;g.bry=bodyRY;
    }
    ell(b,g.flop?g.bx:16,bodyY,bodyRX,bodyRY,C.base);
    ell(b, hx, hy, marmot?7.6:8.4, 6.4, C.base);
    if (p.cheeks || g.anim==='eat'&&!g.drinking) {
      for(const d of [-1,1]) {
        const fill=p.cheeks?3:2.1+g.bite*.38;
        ell(b,hx+7*d,hy+2.4,fill,2.6,C.base);
        ell(b,hx+6.8*d,hy+3,fill-.3,1.5,C.light,true);
      }
    }
    if (!lie && !g.keys&&!g.shortLeg) {
      for(const d of [-1,1]){
        const x=16+d*4+Math.round((g.swing||0)*.51), y=held?Math.round(bodyY+bodyRY-1):27-(d<0?g.pawL:g.pawR);
        if(held){
          ell(b,x-d,y-1,2.2,1.65,C.base);
          b.set(x-d,y-1,C.light);
        }
        rect(b,x-1,y,3,2,C.paw);
      }
    }
    for (const d of [-1,1]) ell(b,hx+d*6,earY,er-1,er-1,C.inner);
    p.__geo = { kind: 'hamster', hx, hy, bodyY, bodyRX, bodyRY, lie, marmot, hatX:hx, hatY:hy };
  }

  // 两脚轮流承重。摆动和小碎步的惯性都来自已走的距离，停住后只收一次，翅膀不再单独计时。
  function groundStep(g,p) {
    const id=p.species, chick=id==='chick', penguin=id==='penguin';
    const w=p.deskTravel, active=g.walk||!!w, run=g.walk?g.anim==='run':w?.run;
    const phase=g.walk?g.cycle:w?.cycle||0;
    const stride=strideSpan(id,run), move=active?ease(w?.move??1):0;
    const turn=phase*Math.PI*2;
    const roll=move&&move*Math.sin(turn-.12);
    const up=move&&move*(.5-.5*Math.cos(2*turn-.44));
    const lag=move&&move*Math.sin(turn-1.12);
    const settle=active&&!g.walk?Math.sin(Math.PI*move):0;
    const brace=g.bow?.press||0, wake=g.bow?.low||0, stretch=g.bow?.lift||0;
    // 先定睛、再侧头，贴近时只低喙小看一下。原地偏身，不主动追到指针底下。
    let peek=0,nod=0;
    if(p.greeting&&!p.petting&&!active&&!g.bow){
      const t=p.greeting.t;
      peek=ease((t-.06)/.27)-ease((t-.59)/.36);
      nod=ease((t-.28)/.15)-ease((t-.48)/.23);
    }
    const bow=nod*.67+brace*1.35+settle*.71;
    const lean=penguin?.96:chick?.38:.58;
    const raise=up*(chick?1.16:penguin?.88:.99)+(run?.46:.15)*move;
    g.stepBird={phase,stride,run,move,roll,up,lag,settle,brace,wake,stretch,peek,nod,
      sway:roll*lean+(run ? .39 : .1)*move+peek*(penguin?.52:.38),
      rise:raise+stretch*.45,
      tuck:bow+wake*(chick?1.38:penguin?2.07:1.12),
      lean:(run?.67:.17)*move+peek*(penguin?.51:chick?.47:1.24)+brace*.8-.31*lag,
      nodY:bow+1.8*wake-stretch*1.03-.69*peek+.48*up,
      slip:move&&Math.sin(2*turn-1.53)*move};
  }

  // 正面偏侧的步态。掌垫停留在地面时，相对身体的退距恰好等于本步已走的距离。
  // 抬脚跨过另一只脚，最后几格先落脚跟再摊开趾蹼。停下时先放低悬着的一脚，再并拢另一脚。
  function groundFeet(b,p,g) {
    const q=g.stepBird,C=p.pal,f=g.f, chick=p.species==='chick', duck=p.species==='duck';
    const rest=chick?2.68:duck?3.16:3.05;
    const contact=q.run?.513:chick?.551:duck?.573:.585;
    const fine=b.fine;
    b.fine=null;
    for(let i=0;i<2;i++){
      const side=i?1:-1, phase=(q.phase+(i?0:.5))%1;
      const swing=Math.max(0,(phase-contact)/(1-contact));
      const arc=Math.sin(swing*Math.PI);
      const lift=arc*(chick?1.44:duck?1.47:1.52)*(q.run?1.16:1);
      const shift=q.stride*(contact*.5-phase+ease(swing));
      // 抬起时趾尖随膝向外绕一个小弧。正面也能从腹下认出另一只脚，不把双蹼画成一只靴子。
      const across=arc*arc;
      const toeArc=(chick?2.42:duck?3.13:3.28)+(i ? .71 : 0);
      const reach=side*((q.run ? .51 : .16)+across*toeArc)+shift*(1-.68*across);
      const first=phase>=.5;
      const close=g.walk?1:first?ease((q.move-.47)/.53):ease(q.move/.55);
      const gather=g.walk?0:Math.sin(Math.PI*close)*.97;
      const x=side*rest+(reach-side*rest)*close;
      const y=Math.max(lift*close,gather);
      const dark=tint(C.paw,.34,0),pad=side<0?tint(C.paw,.14,0):C.paw;
      const claw=tint(C.paw,.31,1);
      function sole(buf,r){
        const base=30*r-1-Math.round(y*r);
        const width=(chick?3:4)*r-(y>.58?r:0);
        const left=Math.round(x*r-width/2);
        const pixel=(dx,dy,c)=>buf.set(16*r+(f>0?left+dx:-left-dx-1),base-dy,c);
        const ankle=Math.floor((width-1)*.42);
        // 跖节从羽毛下探出，蹼端收圆，细网格保留短趾沟。
        const shin=2*r-(y>.82?1:0);
        for(let j=1;j<=shin;j++){
          pixel(ankle,j,j<r?pad:dark);
          if(r>1||!chick)pixel(ankle+1,j,j<r?pad:dark);
        }
        // 腿根向腹部收。先确认踝顶确实贴到羽缘，不能靠外描边把分离的脚连起来。
        let joint=16*r+(f>0?left+ankle:-left-ankle-1);
        let root=base-shin;
        for(let j=0;j<4*r&&!buf.get(joint,root-1);j++){
          buf.set(joint,--root,dark);
          const toward=p.__geo.cx*r-(joint+.5);
          if(Math.abs(toward)>1.22*r) {
            joint+=Math.sign(toward);
            if(buf.get(joint,root))break;
            buf.set(joint,root,dark);
          }
        }
        const soleShade=r===2?tint(pad,.16,0):pad;
        for(let j=0;j<width;j++)pixel(j,0,j===0||r===2&&j===width-3?dark:soleShade);
        if(!chick){
          for(let j=1;j<width-1;j++)pixel(j,1,j===width-2?claw:pad);
          if(r===2)for(let j=1;j<width-2;j++)pixel(j,2,j===1?dark:pad);
        }
        if(r===2){
          pixel(width-2,1,claw);pixel(1,1,pad);
          if(!chick)pixel(width-3,1,tint(pad,.22,0));
        }
      }
      sole(b,1);
      if(fine)sole(fine,2);
    }
    b.fine=fine;
  }

  // 扑到地面时，近爪先撑住，两只后脚错开收拢，白尾尖稍慢地扫过肩后。
  // 只有室外雪地画轻微积雪。桌面和屋内让前腕、小鼻尖直接落地。
  function rollPads(b,p,g,paint){
    const id=p.species,u=g.flop;
    if(id==='seal'||u<.04)return;
    const C=p.pal,{f,t,bx,by,brx,bry}=g;
    const hoof=hooves.has(id),ham=id==='hamster',short=ham||id==='pig'||id==='hippo'||id==='porcupine';
    const shade=tint(C.base,.26,0),pad=hoof?C.hoof||C.dark:C.paw||C.light;
    const stop=bx-f*2.1,turn=ease(u*1.45);
    if(paint&&turn>.14&&id!=='porcupine'){
      const r=Math.min(5.34,brx*.61)*turn;
      ell(b,stop,by+.73,r,bry*.65*turn,C.light,true);
      if(b.fine&&turn>.68)stitch(b.fine,stop-1,by+.83,stop+.53,by+.51,tint(C.light,.16,0));
    }
    // 远侧先收腿，近侧略晚。后足向外蹬，两只前足蜷在下巴旁。
    for(const near of [false,true])for(const back of [true,false]){
      const k=ease(near?u*1.32-.28:u*1.39),beat=Math.sin(t*(back?9.24:6.36)+(near?0:1.33));
      const outer=back?-.64*brx:.26*brx,base=bx+f*(outer-(near?1.22:-1.29));
      const x=base+f*k*((back?-1:1)*.72+beat*.61);
      const y=27.1-(near?.91:1.83)*turn-(near?4.69:9.14)*k+(short?.82:0)*k+beat*k;
      const fur=near?C.base:shade,ankle=near?C.light:tint(C.light,.22,0);
      const r=(ham?1.5:hoof?1.62:1.88)*(turn*.43+.57);
      if(!paint){
        jointLine(b,base,Math.min(27,by+(near?.81:-1.18)),x,y,1.64,r,fur);
      }else if(k>.11){
        ell(b,x,y+.93,r,1.15,ankle,true);
        ell(b,x,y,r,r,fur,true);
        if(hoof){
          ell(b,x,y-.42,r-.17,.95,pad,true);b.setOn(x,y-.92,shade);
        }else{
          ell(b,x,y-.12,r-.46,r*.72,pad,true);
          const toe=ham?C.inner:tint(C.inner||C.nose,.34,1);
          b.setOn(x,y+.36,toe);
          if(b.fine)for(const d of [-1,0,1])b.fine.setOn(2*x+1.82*d,2*y-2.03+.71*Math.abs(d),toe);
        }
      }
    }
  }

  function pounceFox(b,p,f){
    const C=p.pal,t=p.pounceTime||0,x=u=>16+u*f;
    const snow=p.scene&&!PP.scene?.inside?.()&&['snow','antarctic'].includes(PP.scene?.view?.());
    const fall=Math.min(1,t/.41),k=fall*fall*(3-2*fall);
    const spring=Math.sin(t*19)*Math.exp(-5*t),peek=Math.max(0,Math.min(1,(t-.74)*5));
    const rise=ease(p.pounceLift||0);
    const hip=16.5+4.72*k-1.83*spring+.13*rise, sway=Math.sin(t*8.46);
    const sock=C.socks||C.dark,shade=tint(C.base,.29,0);
    // 尾根在臀后，尾端沿弧线展开，末梢留两簇浅毛。
    for(let j=0;j<=13;j++){
      const u=j/13,lag=Math.sin(t*6.77-u*1.78);
      const tx=x(-4.25-8.58*u+3.6*u*u*u+1.65*u*lag-3.26*u*rise);
      const ty=hip-2.4-(13.1-9.31*rise)*u+.73*Math.sin(4.8*u)-1.35*lag*u;
      const r=2.65+1.24*Math.sin(Math.PI*u)-1.93*u**4;
      ell(b,tx,ty,r,r*1.18,u>.69?C.light:C.base);
      if(u<.64)b.setOn(tx-2.4*f,ty,shade);
      if(j===10)b.setOn(tx+f,ty+2.78,C.light);
      if(b.fine&&u>.6)stitch(b.fine,tx-f*.2,ty+1.83,tx+.37*f,ty+.66,tint(C.light,.16,0),C.light);
    }
    for(const d of [-1,1]){
      const bend=Math.max(0,d*sway)*(1-.59*k);
      const foot=x(-4.3+d*3.59+1.28*bend-2.37*rise),y=hip-6.5+2.29*k-1.85*bend+9.37*rise;
      ell(b,foot,y+3.7,2.52,3.69,d<0?shade:C.base);
      ell(b,foot,y,2.09,2.52,sock);
      ell(b,foot,y+.25,1.13,1.04,C.inner);
      b.setOn(foot-.86,y-1.78,C.light);b.setOn(foot+.64,y-1.58,C.light);
    }
    ell(b,x(-4.6),hip,6.23,5.74,C.base);
    ell(b,x(-1.77),hip+2.15,6.7,6.24,C.base);
    ell(b,x(-4.83),hip+2.06,3.86,3.63,tint(C.base,.14,1),true);
    const hx=x(4.04+.33*sway-.87*rise),hy=22.63+.79*spring-1.31*peek-5.41*rise;
    for(const d of [-1,1]){
      const u=x(3.92+d*6.78-1.12*rise),y=27.66-.36*sway*d;
      jointLine(b,u,25.1-2.73*rise,u,y-.42,2.34,2.21,C.base);
      ell(b,u,y,2.84,1.86,sock);
      b.setOn(u+f,y+.73,C.light);
      const tip=hx+d*(6.7+1.22*k),v=hy-10.22+.42*d*sway-.58*rise;
      // 外耳尖只有一个细格。反弹时用短耳脊接住尖端，避免两种网格各自取整后掉下一粒。
      jointLine(b,tip-d*.39,v+1.13,tip-d*1.32,v+4.25,.92,1.07,C.dark);
      poly(b,[[hx+d*2.1,hy-4],[tip,v],[hx+d*6.77,hy-.25]],C.dark);
      poly(b,[[hx+d*2.8,hy-3.35],[tip-d*.52,v+1.64],[hx+d*6.4,hy-.35]],C.inner);
    }
    ell(b,hx,hy,7.9,5.89+.45*rise,C.base);
    ell(b,hx,hy+2.81,6.54,2.74,C.light,true);
    for(const d of [-1,1]){
      const u=hx+d*4.12;
      ell(b,u,hy+1.92,3.6,2.04,C.light,true);
      b.setOn(u+d*2,hy-.27,C.light);
      if(b.fine)stitch(b.fine,u+d*2.1,hy-.7,u+d*1.03,hy+.31,C.light,C.base);
    }
    const tip=Math.round(hx+.8*f),sniff=Math.round(hy+4.45-.12*peek+.4*Math.sin(t*14));
    if(snow){
      ell(b,x(6.18),28.26,8.8,1.31,'#b0cedd');
      for(const r of [-.53,3,6.5,11.29,13.12])ell(b,x(r),27.66,2.55,1.32,'#e5f3fc');
    }
    outlineSel(b);
    if(!snow||peek>.92){
      rect(b,tip-1,sniff-1,3,1,C.nose);b.set(tip,sniff,C.nose);
      if(b.fine)b.fine.set(tip*2,sniff*2-2,tint(C.nose,.44,1));
    }
    const look=p.eyes||'open';
    b.eyes=[];
    for(const d of [-1,1])drawEye(b,hx+3*d,hy,look,p.look||[0,0],d<0,C,C.base);
    if(p.hat)drawHat(b,p.hat,hx,hy-.41,f);
    b.head=[(b.eyes[0][0]+b.eyes[1][0]+1)*.5,b.eyes[0][1]+.5];
    b.poseTransform='buried';
    sceneRim(b,p);
    return b;
  }

  function drawPenguin(b,p,g) {
    const C=p.pal,{f,t,anim,lie}=g;
    const held=anim==='held', eating=anim==='eat', flying=['dance','jump','fall'].includes(anim)||p.struggle;
    const q=g.stepBird,slide=anim==='slide'?Math.abs(p.quarter||0):0;
    const stroke=Math.sin(t*12.23)*slide;
    let ry=(lie?7:held?11.5:10.1)+g.inhale*.48, rx=lie?10.6:8.4;
    let cy=(lie?22.1:held?17:18.6)-g.inhale*.48;
    if (held) { const st=p.stretch??.5;ry+=st*4.5;cy+=st*4.5; }
    if (g.jsy) {cy=29.5-(29.5-cy)*g.jsy; ry*=g.jsy; rx*=g.jsx;}
    if(eating) {ry-=1+g.bite*.9;cy+=1+g.bite*.9;rx+=.65;}
    if(q){
      const sink=q.tuck+q.wake;
      cy+=sink-q.rise;ry-=sink;rx+=q.tuck*.32+q.wake*1.51;
    }
    // 腹滑时背脊逐渐放平，脚蹼从身体下方收向身后。眼睛和喙仍朝前。
    if(slide){
      rx+=(10.64-rx)*slide;
      ry+=(5.84+.16*stroke-ry)*slide;
      cy=29.44+.11*slide-ry;
    }
    const cx=16+(q?f*q.sway:Math.round(g.roll)*.9)+g.swayX*.42-1.86*f*slide;
    if(slide)for(const d of [-1,1]){
      const u=cx+3*d*(1-slide)-f*(9.15+d*.78)*slide,y=28.14-4.42*slide+d*stroke*1.2;
      ell(b,u,y,2.36,1.47,d<0?tint(C.paw,.22,0):C.paw);
      ell(b,u-f*1.36,y-.35,1.68,1.03,C.paw);
      b.setOn(u-1.83*f,y-.82,tint(C.paw,.4,1));
    }
    const reach=flying?Math.round(2+2*Math.sin(t*10)):g.walk&&!q?Math.round(Math.abs(g.roll)):0;
    if(!g.keys)for(const d of [-1,1]){
      const lift=q ? .42*q.move+q.up*.39+q.stretch*1.85+q.brace*.7+(d*f>0?q.nod*.52:0)-d*f*q.lag*.78 :
        reach+(held?Math.max(0,d*(g.swing||0)*.7):0)+(g.fan>0&&d===f?g.fan:g.fan<0&&d!==f?-g.fan:0);
      const x=cx+d*(rx+1+lift),y=cy+5-2*lift;
      if(slide){
        const tx=x-f*(d===f?1.77:0)*slide;
        const ty=Math.min(28.2,y-(d===f?5.76:4.22)*slide+d*stroke);
        poly(b,[[cx+d*4,cy-2.54],[tx-d,ty-2],[tx+d*1.25,ty-.38],[tx+d*.59,ty+1],[cx+d*3,cy+3.6]],C.base);
        ell(b,tx,ty,1.59,1.31,C.base);
        continue;
      }
      if(q){
        poly(b,[[cx+d*5,cy-3.2],[cx+d*(rx+.16),cy-.9],[x+d*1.07,y-1.13],[x-d*.83,y+.91],[cx+d*5.1,cy+4.4]],C.base);
        ell(b,x,y-.06,1.22,1.17,C.base);
        if(b.fine){
          stitch(b.fine,x-.25*d,y+.34,x-1.07*d,y-.04,tint(C.base,.43,1));
          stitch(b.fine,x-1.07*d,y-.04,x-2.17*d,y-1.46,tint(C.base,.32,1));
        }
      }else poly(b,[[cx+d*5,cy-3.2],[x,y-2],[x,y],[x-d*1.2,y+.8],[cx+d*5.6,cy+4.1]],C.base);
      b.setOn(x-d,y-1,tint(C.base,.34,1));
      if(b.fine)stitch(b.fine,x-d,y-1,x-2.8*d,y-1.73,tint(C.base,.26,1),C.base);
    }
    ell(b,cx,cy,rx,ry,C.base);
    const hx=cx+g.swayX*.68+f*(q?q.lean-q.roll*.47:eating?1+.65*g.bite:0)-(g.swing||0)*.52+f*7.68*slide;
    const fy=cy+(lie?-1.6:eating?-2.6+g.bite*.9:-4.7)+g.dip*.65+g.wash*.5+(q?q.nodY-.27*q.slip+1.21*q.wake:0)+slide*.21-.42*stroke;
    ell(b,hx,fy,7.2,5.6,C.base);
    if(!q&&!slide&&!lie&&!g.keys)for(const d of [-1,1]) {
      const x=Math.round(cx-.5+3*d+(g.swing||0)*.5), y=Math.min(28+(g.extra||0),Math.round(cy+ry-1))-(Math.round(g.roll)===-d?1:0);
      rect(b,x-1,y,3,2,C.paw);b.set(x+2*d,y+1,C.paw);
      b.set(x,y+1,tint(C.paw,.27,0));
    }
    p.__geo={kind:'penguin',slide,cx,cy,ry,rx,lie,f,hx,fy,hatX:hx,hatY:fy-.25};
  }

  // 海龟：背着一个有花纹的龟壳，头和四只鳍从壳里伸出来；睡觉时头缩回去一半
  function drawTurtle(b, p, g) {
    const C = p.pal, f = g.f, t = g.t, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const move = ['walk','run','jump','fall'].includes(anim);
    const paddle = move ? Math.sin(t*(anim==='run'?8:5)) : anim==='held'?.3*(g.swing||0)+.28*Math.sin(t*4) : g.fan*.52+Math.sin(t*1.8)*.2;
    let [cy,ry,rx]=blobFit(g,p,lie?23.4:22,lie?5.4:6.2,11.2);
    if (g.keys) cy-=1.6;
    const cx=16+(g.jsk||0)*.4,a=g.visit;
    if(a){cy+=a.low*.62-a.lift*.527;ry-=a.low*.62-a.lift*.527;}
    // 后鳍贴着壳，前鳍左右交替划水。敲键盘时前鳍移到键盘上。
    for (const d of [-1,1]) {
      const beat=a?(d===f?2.12*a.settle+1.12*a.ripple:-.735*a.lift):0;
      const x=cx+d*(rx-1), y=cy+ry-2.4, lift=Math.round(1.8*d*paddle+beat);
      ell(b,x-2*d,y+2,2.6,1.6,C.paw);
      if (!g.keys) {
        const v=Math.min(27.3,y-lift);
        ell(b,x,v,3.6,2.2,C.base);
        ell(b,x+d*2,v-.3,2,1.2,C.paw);
        b.setOn(x+d*2,v-1,C.light);
        b.setOn(x+d,v+1,C.dark);
        if(b.fine)for(const s of [-1,1])stitch(b.fine,x+d*(2+s*.6),v+.26,x+d*(2.41+s*.6),v+.87,C.dark);
      }
    }
    // 抬高龟背，头探在前缘下面，后方还能看见几块相接的盾片。
    const sy=cy-2.5;
    ell(b,cx,sy,rx,ry+2.6,C.rim);
    ell(b,cx,sy-.5,rx-1.2,ry+1.8,C.shell);
    for (const [x,y] of [[0,-5],[-5,-3.8],[5,-3.8],[-7.2,.4],[7.2,.4],[-5,4],[5,4]]) {
      const u=cx+x,v=sy+y;
      const f=b.fine;
      if(f) {
        // 盾片由相接的深缝隔开。左上是受光边，右下收进壳缘。
        const cell=(w,h,dy,col)=>poly(f,[[2*u-w,2*v-h*.55+dy],[2*u,2*v-h+dy],
          [2*u+w,2*v-h*.55+dy],[2*u+w,2*v+h*.55+dy],[2*u,2*v+h+dy],[2*u-w,2*v+h*.55+dy]],col,true);
        cell(5,4.95,.28,tint(C.shell,.26,0));cell(4.25,4,-.07,C.shell2);
        stitch(f,u-1.78,v-.87,u-.12,v-1.76,tint(C.rim,.27,1));
        stitch(f,u+1.44,v+.74,u+.33,v+1.52,C.shell);
        stitch(f,u-.82,v-.46,u-.42,v-.68,C.rim);
        b.fine=null;
      }
      poly(b,[[u-2,v-1],[u,v-2],[u+2,v-1],[u+2,v+1],[u,v+2],[u-2,v+1]],C.shell2,true);
      b.setOn(u-1,v-1,C.rim);b.setOn(u,v+1,tint(C.shell,.18,0));
      if(f)b.fine=f;
    }
    // 先缩到壳边，再慢半拍伸颈。鳍仍留在背甲下方。
    const hx=cx+f*(lie?.6:1.8)+g.swayX*.75+g.fan*.5+(a?f*(4.46*a.reach-1.26*a.brace-1.22*a.low):0);
    const hy=lie?cy+1:g.keys?cy-3:cy-1.2+(anim==='eat'?g.bite*.78:Math.round(.6*paddle))+
      (a?1.53*a.low+.85*a.brace-(1.584+1.37*a.aim)*a.reach:0);
    const hr=lie?4.4:5.6;
    ell(b,hx,hy+.5,hr+1.6,hr+.6,'#49352d');
    ell(b,hx,hy,hr+.8,hr-.3,C.base);
    ell(b,hx,hy+2.5,4,1.9,C.light,true);
    g.hx=hx-f*.6; g.hy=hy-.2; g.hrx=hr; g.hry=hr-.6;
    p.__geo={kind:'turtle',hatX:hx,hatY:hy-hr+6.5};
  }
  // 螃蟹：扁扁宽宽的壳，一对眼睛举在小柄上，两只大钳子，横着走
  function drawCrab(b, p, g) {
    const C = p.pal, f = g.f, t = g.t, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const scuttle=['walk','run','dance'].includes(anim);
    const snip=['eat','groom','dance'].includes(anim);
    let [cy,ry,rx] = blobFit(g,p,lie?23.6:21.6,lie?4.6:5.6,9.6);
    const a=g.visit;
    if(a){
      const settle=a.low*.79+a.brace*.48-a.lift*.57;
      cy+=settle;ry-=settle;
    }
    const cx=16+(g.jsk||0)*.4+(scuttle?Math.round(Math.sin(t*9)*.8):0);
    for(const d of [-1,1]) {
      // 三条腿交错迈步。最前面的钳子有深色内侧和两只浅色尖。
      for(let i=0;i<3;i++) {
        const x=Math.round(cx-.5)+d*(8-i*2);
        const reach=scuttle&&Math.sin(t*13+i+d)>0||anim==='held'&&g.swing*d>.8?1:0;
        const y=cy+ry-2+reach;
        b.set(x,y,C.paw); rect(b,x+d,y,1,2,C.paw); rect(b,x+d,y+1,1,lie?1:2-reach,C.dark);
      }
      if (!g.keys) {
        const x=cx-.5+d*10.71;
        const lift=snip?Math.sin(t*9+d*1.4):Math.sin(t*2.7+d);
        // 近钳先抬起来开合，远钳贴住壳，睡醒时两只钳伸展。
        const signal=a&&(a.wake||d===f);
        const up=a?(signal?(3.51+.89*a.aim)*a.lift+.39*a.ripple-.77*a.brace:-1.11*a.lift)-2.13*a.low:0;
        const y=Math.round(cy-(lie?0:4)-lift*(snip?2.2:.8)+(g.swing||0)*d*.72-up);
        const shut=signal&&a.lift>.31?a.ripple>.14:lie||lift>.55;
        const color={s:C.dark,c:C.base,p:C.light};
        const rows=shut?['.p..p.','.ccpc.','.cccc.','sccccs','.sccs.','..ss..']:
          ['p....p','cc..cc','sc..cs','sccccs','.sccs.','..ss..'];
        poly(b,[[x-4*d,cy-1],[x-d,y+1],[x+d,y+2],[x-d,cy+2],[x-4*d,cy+2]],C.paw);
        if(b.fine) {
          const rows=shut?['..pp....pp..','..pcc..ccp..','..phccpccp..','..chccpccs..',
            '.shcccccscs.','.schcccccsc.','sscccccccccs','ssccccccccss','.scccccccss.','..ssccccss..','...ssssss...','....ssss....']:
            ['.pp......pp.','pch......chp','pccp....pccp','scch....cccs','shcc....cccs','shccs..scccs','shcccccccccs','sshhccccccss',
            '.scccccccss.','..ssccccss..','...ssssss...','....ssss....'];
          color.h=tint(C.base,.36,1);
          for(let j=0;j<rows.length;j++)for(let i=0;i<12;i++){
            const q=color[rows[j][i]];
            if(q)b.fine.set(2*x+1+d*(i-5.5)+d-.5,2*y-6+j,q);
          }
        }
        const fine=b.fine;
        if(fine)b.fine=null;
        for(let j=0;j<rows.length;j++) for(let i=0;i<6;i++) {
          const c=color[rows[j][i]];
          if(c) b.set(x+d*(i-2),y+j-3,c);
        }
        if(fine)b.fine=fine;
      }
    }
    const ey=lie?cy-ry+1.4:cy-ry-3.2+(a?2.86*a.low+.64*a.brace-1.064*a.lift:0);
    if (C.hermit) {
      const sx=cx-f*4,sy=cy-5.8;
      ell(b,sx,sy,7.4,7.8,C.shellCol);
      for(let i=0;i<3;i++) ell(b,sx+i*.6,sy-1-i*1.8,5-i*1.4,1,'#dfb187');
    }
    for (const d of [-1,1]) {
      const x=cx+d*4+f*.4;
      if (!lie) rect(b,x-.6,ey,2,cy-ry-ey+1,C.dark);
      ell(b,x,ey,2.7,2.6,C.light);
    }
    ell(b,cx,cy,rx,ry,C.base);
    ell(b,cx,cy+3.3,rx-3,2.2,tint(C.base,.29,1),true);
    g.hx=cx; g.hy=ey; g.hrx=6; g.hry=4;
    p.__geo={kind:'crab',hatX:cx,hatY:cy-ry+3,cx,cy,ey};
  }
  // 章鱼：四只后腕舒展在两边，前腕抱起、落下，吸盘只点在转弯处。
  function drawOctopus(b, p, g) {
    const C = p.pal, f = g.f, t = g.t, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const air = anim === 'jump' || anim === 'fall';
    let [cy, ry, rx] = blobFit(g, p, lie ? 18.6 : 15.4, lie ? 6.8 : 8.2, lie ? 10 : 8.6);
    const a=g.visit;
    if(a){cy+=2.54*a.low+.91*a.brace-1.482*a.lift;ry+=.79*a.lift-1.06*a.low;rx+=1.22*a.low-.418*a.lift;}
    const surge=g.walk?g.roll:g.anim==='dance'?g.fan*.55:0;
    const cx = 16 + (g.jsk || 0) * 0.5 + .65*g.swayX+(a?f*(1.05*a.reach-.47*a.brace):0);
    // 腕足从头囊下方自由垂落。被托起时保持柔软的长短层次。
    const hanging=anim==='held'&&g.swing!=null;
    if(hanging)cy=12.7+ry*.26;
    cy+=surge*.78+g.bite*.5;rx+=surge*.48;ry-=surge*.35;
    const lift=!g.keys&&(g.wash||g.bite);
    // 交替抬腕时露出后排腕之间的暗色薄膜，胸口不要被挖成空洞。
    if (lift)ell(b,cx,cy+ry+.5,5.4,3.7,C.dark);
    const spread=g.keys?7:lie?11:9;
    const foot=hanging?Math.round(cy+ry+8):g.keys?24:lie?28:29;
    for (let j=0;j<2;j++) for (const d of [-1,1]) for (let k=0;k<2;k++) {
      if (j===1&&k===0&&(g.keys||lift&&d===f))continue;
      const inner=j===1, u=inner?(k?4:1.6):(k?7:5.5);
      const phase=(g.walk?g.cycle*2*Math.PI:t*(lie?.9:2.4))+k*1.3+d*1.1+j;
      if(a&&a.lift>.025&&!inner&&k&&(d===f||a.wake)){
        // 邀请时只翻起外腕。腕尖先露两枚吸盘，弧线收回时重新藏到后排。
        const twist=a.ripple*1.882*d*f;
        const start=cy+ry-4, base=cx+d*6;
        const endY=foot-1-(10.91+2.66*a.aim)*a.lift+twist;
        const span=4.89+.18*a.lift-.512*a.settle;
        let prevX=base,prevY=start;
        for(let i=1;i<=12;i++){
          const s=i/12,u=Math.sin(s*Math.PI),tip=s*s;
          const x=base+d*(s*span+a.lift*(1.74*u-1.92*tip+twist*.32));
          const y=start+(endY-start)*s+u*(.35+4.86*a.lift);
          const r=1.98-s*1.14;
          jointLine(b,prevX,prevY,x,y,r+.11,r,C.paw);
          if(b.fine&&i>=6&&!(i%3)){
            ell(b.fine,(x-.45*d)*2,y*2,1.42,1.17,C.light,true);
            b.fine.setOn((x-.45*d)*2,y*2,tint(C.base,.29,0));
          }
          prevX=x;prevY=y;
        }
        continue;
      }
      const reach=inner?(k?6:2):spread+(k?2:-1)+surge;
      const end=foot-(inner?0:1)-(air?1:0)-(hanging?Math.round(1.5+1.4*Math.sin(phase)):0);
      const start=cy+ry-4;
      const len=Math.max(1,Math.round(end-start));
      for (let i=0;i<=len;i++) {
        const a=i/len, curl=Math.sin(phase+2.4*a)*a*(lie ? .34:1.2);
        const x=cx+d*(u+(reach-u)*a+curl)+(hanging?g.swing*a*(1+.25*a):0), y=start+i-(a>.8?Math.max(0,Math.cos(phase)*2):0)-a*a*(g.anim==='knead'&&d*g.fan>0?2:0);
        const w=i===len?1:i===len-1?2:3;
        rect(b,x-w/2,y,w,1,inner?C.base:C.paw);
        if(i===len-2 || inner&&i===len-4){
          b.setOn(x-d,y,C.light);b.setOn(x+d,y,C.dark);
          if(b.fine){
            const pad=2*x-d;
            ell(b.fine,pad,2*y+.6,1.8,1.3,C.light,true);
            b.fine.setOn(pad-.5,2*y+.5,tint(C.paw,.27,0));
          }
        }
      }
    }
    ell(b, cx, cy, rx, ry, C.base);
    // 头顶的斑点
    for (const [dx, dy, r] of [[-3.6, -4, 1.4], [2.6, -5, 1], [4.4, -1.6, 0.9]]) ell(b, cx + dx, cy + dy, r, r * 0.9, C.light);
    g.hx = cx; g.hy = cy + 1.4; g.hrx = rx; g.hry = ry;
    if(b.fine){
      stitch(b.fine,cx-4,cy-4,cx-3.2,cy-4.74,tint(C.light,.35,1));
      stitch(b.fine,cx+2.3,cy-5.2,cx+3,cy-5.2,tint(C.light,.27,1));
    }
    p.__geo = { kind: 'octopus', hatX: cx + f * 0.5, hatY: cy - ry + 6.5, lift };
  }

  // 通用：按果冻弹簧/被拎起来调整一个“圆团子”身体
  function blobFit(g, p, cy, ry, rx) {
    if (g.anim === 'held') { const st = p.stretch ?? 0.5; ry += st * 4.5; cy = 13 + ry; }
    if (g.jsy) { const G0 = 29.5; cy = G0 - (G0 - cy) * g.jsy; ry *= g.jsy; rx *= g.jsx; }
    // 小动物吸气时只抬胸，肚皮底边与落足点保持在同一排。
    const spread=g.inhale*.48-g.dip*.45;
    return [cy-spread, ry+spread, rx+g.inhale*.18];
  }

  // 青蛙：扁扁的一团，眼睛长在头顶的两个小包上，后腿折在身体两边
  function drawFrog(b, p, g) {
    const C = p.pal, f = g.f, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const air = anim === 'jump' || anim === 'fall';
    const held = anim === 'held';
    let [cy, ry, rx] = blobFit(g, p, lie ? 23.6 : air ? 18.4 : 22.2, lie ? 5.6 : 6.6, lie ? 11 : 10.4);
    if (anim === 'land' || anim === 'crouch') { cy += 1.2; ry -= 1; rx += 1; }
    const cx = 16 + (g.jsk || 0) * 0.5;
    const a=g.visit;
    if(a){
      // 指尖先留在原处，收膝、探头、轻轻鼓起喉囊。
      const dip=a.low*1.114+a.brace*1.16-1.38*a.lift-.677*a.ripple;
      ry-=dip;cy+=dip;rx+=.51*dip;
    }
    const hx=cx+f*.6+g.swayX*.52-g.wash*.35*f+(a?f*(1.593*a.reach-.45*a.brace):0);
    // 后腿
    if (held && g.swing!=null) {
      for(const d of [-1,1]){
        const knee=cx+d*6+g.swing*.33, y=cy+ry-2;
        const foot=Math.round(knee+g.swing*.66), v=Math.round(y+5-(g.strain||0)*d);
        ell(b,knee,y,2.45,2.35,C.base);
        for(let j=1;j<6;j++)ell(b,knee+(foot-knee)*j/5,y+j,1.27,1.2,C.base);
        rect(b,foot-1,v,3,2,C.paw);b.set(foot+2*d,v+1,C.paw);
        b.set(foot+d,v,C.light);
      }
    } else if (air || held) {
      rect(b, Math.round(cx - 7), Math.round(cy + ry - 3), 3, 7, C.base); rect(b, Math.round(cx + 4), Math.round(cy + ry - 3), 3, 7, C.base);
      rect(b, Math.round(cx - 8), Math.round(cy + ry + 3), 4, 2, C.paw); rect(b, Math.round(cx + 4), Math.round(cy + ry + 3), 4, 2, C.paw);
    } else {
      ell(b, cx - rx + 1.2, cy + ry - 2.6, 3.8, 2.8, C.base);
      ell(b, cx + rx - 1.2, cy + ry - 2.6, 3.8, 2.8, C.base);
    }
    // 眼睛包
    const eyY=cy-ry+(lie?1.6:.8)+g.wash*.42+g.bite*.68;
    ell(b, hx - 5, eyY, 3.4, 3.2, C.base); ell(b, hx + 5, eyY, 3.4, 3.2, C.base);
    ell(b, cx, cy, rx, ry, C.base);
    if (!lie && !air && !held && !g.keys) {
      rect(b, Math.round(cx - 6), 27 - g.pawL, 3, 2, C.paw); rect(b, Math.round(cx + 3), 27 - g.pawR, 3, 2, C.paw);
    }
    p.__geo = { kind: 'frog', cx, cy, rx, ry, hx, eyY, lie, hatX: hx, hatY: eyY + 2 };
  }

  // 小鸡：一个圆滚滚的毛球，头顶一撮呆毛
  function drawChick(b, p, g) {
    const C = p.pal, f = g.f, t = g.t, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const peck = anim === 'eat';
    let [cy, ry, rx] = blobFit(g, p, lie ? 23 : 20.8, lie ? 6.6 : 7.8, lie ? 9.4 : 8.4);
    if (g.keys) cy -= 1.2;
    const q=g.stepBird, bob=q?q.rise:g.walk?Math.abs(g.roll)*.82:0;
    let cx=16+(g.jsk||0)*.5+g.swayX*.65+(peck ? f*(.7+.65*g.bite):0);
    if (peck) {const dip=.25+g.bite*.82; cy+=dip; ry-=dip;}
    if(q){
      const sink=q.tuck*.63+.31*q.wake;
      cx+=f*q.sway;cy+=sink+q.wake*.9;ry-=sink;rx+=q.tuck*.21+.71*q.wake;
    }
    cy -= bob;
    const top = cy - ry;
    // 呆毛
    const tx = Math.round(cx+f*.5-g.listen-(q?f*(q.lag*.71+q.move*.65+q.brace):0));
    if(q&&!C.comb){
      // 主绒贴着头顶，只有分叉的毛尖随上一步轻轻偏过去。
      const drift=q.lag*.66+q.move*.55+q.brace;
      const tip=top-.81+q.slip*.26+q.settle*.36;
      const u=cx-f*drift-.46*g.listen;
      ell(b,cx,top+.64,2.41,1.01,C.base);
      ell(b,u-1.11*f,tip+.08,1.25,1.02,C.base);
      ell(b,u+1.2*f,tip+.29,.93,.87,C.base);
      ell(b,u,top+.3,1.67,1.01,C.base);
      if(b.fine){
        stitch(b.fine,u-1.62*f,tip-.08,u-.25*f,tip+.51,C.light);
        stitch(b.fine,u+1.47*f,tip+.11,u+.68*f,tip+.83,tint(C.base,.46,1));
      }
    } else {
      b.set(tx, Math.round(top) - 1, C.base); b.set(tx + 1, Math.round(top) - 2, C.base); b.set(tx - 1, Math.round(top) - 2, C.base); b.set(tx, Math.round(top) - 2, C.base);
      if(C.comb){
        if(q)ell(b,cx,top+.08,2.53,1.13,C.base);
        rect(b,tx-1,Math.round(top)-2,3,2,C.comb);
      }
    }
    // 小翅膀
    const flap=q?q.move*(q.run?.87:.43)+q.stretch*1.42+.3*q.up+q.settle*.17:['walk','run','jump','fall','dance'].includes(anim)||p.struggle ? 1+Math.sin(t*12) : 0;
    if(!g.keys) for(const d of [-1,1]) {
      const lift=q?flap+d*f*(q.lag*(q.run?.77:.47)+q.nod*.34)+q.brace*.64:
        flap+(anim==='held'?Math.max(0,d*(g.swing||0)*.51):0)+(g.wash>0&&d===-f?g.wash/2:anim==='knead'?g.fan*d*.58:0);
      const x=cx+d*(rx-.6+lift),y=cy+1.2-lift*2;
      ell(b,x,y,2.6,3.4-lift*.5,C.base);
      if(q){
        if(d<0)q.leftWing=lift;else q.rightWing=lift;
        ell(b,x+d*.79,y+1.11,1.89,1.54,C.base);
        if(b.fine)stitch(b.fine,x+d*1.2,y-.27,x+d*.7,y+.86,C.light);
      }
      b.setOn(x+d,y,C.light);b.setOn(x+d,y+1,C.dark);
    }
    ell(b, cx, cy, rx, ry, C.base);
    if (!q && !lie && !g.keys) {
      const fy = Math.round(Math.min(cy + ry + 1, 28 + (g.extra || 0)));
      for (const d of [-1,1]) {
        const y=fy-Math.max(0,Math.round(g.roll*d*1.55)),x=Math.round(cx-.5+2.6*d+(g.swing||0)*.5);
        rect(b,x,y-1,1,2,C.paw); rect(b,x-1,y+1,3,1,C.paw);
      }
    }
    p.__geo = { kind: 'chick', cx, cy, rx, ry, hx:cx + f*(.6-g.wash*.42+(q?q.lean-q.roll*.24:0)), hy:cy-1.6+(peck?.4*g.bite:q?q.nodY*.62-.24*q.slip:0), lie, peck, hatX: cx, hatY: top + 5.5 };
  }

  // 鸭子：横着的身体 + 坐在前面的圆脑袋 + 扁扁的大嘴
  function drawDuck(b, p, g) {
    const C = p.pal, f = g.f, t = g.t, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const held = anim === 'held';
    const q=g.stepBird, wob=q?0:Math.round(g.roll);
    let [by, bry, brx] = blobFit(g, p, lie ? 24.4 : 23.2, lie ? 4.8 : 5.6, lie ? 10.6 : 9.6);
    if(q){ by+=q.tuck*.49-q.rise; bry-=q.tuck*.49;brx+=q.tuck*.28; }
    const cx = 16 + (q?f*q.sway:wob*.7) + (g.jsk || 0) * 0.3 + (g.swing||0)*.55;
    let hx = cx + f * 1.6 + (g.jsk || 0) * 0.6 - (g.swing||0)*.55, hy = lie ? 19.5 : held ? 9.5 : 13.6;
    if (anim==='eat') { hx+=f*(1+g.bite); hy+=2.1+2.3*g.bite; }
    if(g.wash||anim==='knead') { hx-=f*(3+g.fan*.7); hy+=2+Math.abs(g.fan); }
    if(anim==='dance') { hx+=g.fan; hy-=Math.abs(g.fan)*.6; }
    hx+=g.swayX*.85;hy+=g.dip-g.inhale*.55;
    if(q){hx+=f*(q.lean-.28*q.roll);hy+=q.nodY+4*q.wake-q.rise*.76-q.slip*.32;}
    const fly=anim==='jump'||anim==='fall'||p.struggle;
    if (fly) {
      const lift=Math.round(4*Math.sin(t*10))-5;
      by-=1.6; hy-=1;
      for (const d of [-1,1]) {
        const x=cx+d*13,y=by+lift;
        poly(b,[[cx+d*2,by-1],[x,y-2],[x+d,y+1],[x,y+4],[cx+d*5,by+3]],C.base);
        poly(b,[[x,y],[x,y+3],[cx+d*6,by+2]],C.dark);
      }
    }
    if (g.jsy && !held) hy = 29.5 - (29.5 - hy) * g.jsy;
    const head = C.head || C.base;
    // 尾巴尖
    if(q){
      const tx=cx-f*(10.73+.62*q.move),ty=by-3.42+.76*q.lag-.54*q.nod+.31*q.settle;
      poly(b,[[cx-f*5,by-2.4],[tx-f*.71,ty-.83],[cx-f*9,by+1.28],[cx-f*6,by+1.35]],C.base);
      ell(b,tx,ty,1.14,1.22,C.base);
      ell(b,tx+f*.41,ty+1.49,.86,1.04,C.base);
      b.setOn(tx+f,ty+.39,C.light);
      if(b.fine)stitch(b.fine,tx+.17*f,ty+1.41,cx-8*f,by-.35,C.dark);
    }else poly(b, [[cx - f * 7, by - 2], [cx - f * 11.5, by - 5.2 - (wob ? 0.6 : 0)], [cx - f * 8.5, by + 1.5]], C.base);
    ell(b, cx, by, brx, bry, C.base);
    ell(b, hx - f * 0.6, hy + 4.6, 3.8, 3.6, head); // 脖子
    ell(b, hx, hy, 6.4, 6, head);
    if (!q && !lie && !g.keys && !fly) {
      for (const d of [-1,1]) {
        const up=wob*d<0, y=held?Math.round(by+bry+1):28-(up?1:0),x=Math.round(cx+.5+d*3+(g.swing||0)*.48)+(up?f:0);
        if(held) {
          const root=cx+d*3;
          for(let j=0;j<4;j++)rect(b,root+(x-root)*j/3-1,y-3+j,2,1,j<2?C.dark:C.paw);
        }
        rect(b,x-2,y,3,2,C.paw);b.set(x+1,y+1,C.paw);b.set(x-1,y,tint(C.paw,.36,1));
      }
    }
    p.__geo = { kind: 'duck', cx, by, brx, bry, hx, hy, lie, fly, hatX: hx, hatY: hy - 6 + 6.5 };
  }

  // 刺猬：背上一整片刺，前面露出奶油色的小尖脸；受惊会缩成刺球
  // 豪猪的刺从背脊向后展开。每根都有深色根部、浅色环纹和一小截尖，不在脸上铺花纹。
  // 豪猪的长刺以肩为起点向后披，和刺猬较短、贴身的一圈刺分开造型。
  function quillFan(b,C,g,cx,cy,p) {
    const high=!g.lie&&(g.anim==='curl'||g.anim==='dance'||g.anim==='jump'||p.petting>.3||p.struggle);
    const rise=high?1.66:g.lie?-2:0;
    const ends=[[-13,2.1],[-15.4,-.8],[-13.7,-3.5],[-15.6,-6],[-14,-7.9],[-13.5,-11.8],
      [-11.15,-12.7],[-9.15,-15.6],[-6.73,-13.42],[-4.63,-16.1],[-2.1,-14.5],[.27,-15.52],[3.27,-13.5],[6,-11.36]];
    const base=tint(C.spine,.18,1),shadow=tint(C.spine,.4,0),stripe=tint(C.tip,.21,0);
    for(let layer=0;layer<2;layer++){
      for(let j=0;j<ends.length;j++){
        if(layer&&j%2)continue;
        const [u,v]=ends[j],scale=layer?.72:1,dx=g.f*scale*(u+(layer?1.2:0)),dy=scale*(v+Math.min(0,v*.1)*rise);
        const rx=g.f*(.12+.17*j),ry=1.38-(j>7?(j-7)*.33:0);
        const n=Math.max(1,Math.ceil(2*Math.max(Math.abs(dx-rx),Math.abs(dy-ry))));
        for(let i=0;i<=n;i++){
          const t=i/n,x=2*(cx+rx+(dx-rx)*t),y=2*(cy+ry+(dy-ry)*t);
          const q=n-i,band=q>=5+j%3&&q<8+j%3;
          const thick=q<3?0:q<10||layer?1:2;
          const wide=Math.abs(dx-rx)<Math.abs(dy-ry);
          for(let k=-thick;k<=thick;k++) {
            const col=q<2?C.tip:band&&k<1?k<0?C.tip:stripe:k<0?base:k===0?C.spine:shadow;
            b.set(Math.floor(x+(wide?k:0)),Math.floor(y+(wide?0:k)),col);
          }
        }
      }
    }
  }
  function longQuills(b,C,g,cx,cy,p) {
    const alert = !g.lie && (g.anim==='dance' || g.anim==='jump' || g.anim==='curl' || p.struggle || p.petting>.3);
    const rise = alert ? 2 : g.lie ? -3 : 0;
    const fan = [[-13,1],[-13,-4],[-12,-9],[-9,-13],[-5,-16],[0,-15],[5,-12],[9,-8],[11,-3]];
    for(let j=0;j<fan.length;j++) {
      const [x,y]=fan[j];
      const dx=x*g.f, dy=y-(y<-5 ? rise : 0);
      const n=Math.max(Math.abs(dx),Math.abs(dy));
      for (let i=0;i<=n;i++) {
        const centerX=cx+dx*i/n,centerY=cy+dy*i/n;
        const width=i===n?1:i>=n-2?2:4;
        const light=i===n || i===n-3 || (i===n-4 && !(j%2));
        const col=light ? C.tip : C.spine;
        if(Math.abs(dx)>Math.abs(dy)) rect(b,centerX,centerY-width/2,1,width,col);
        else rect(b,centerX-width/2,centerY,width,1,col);
      }
    }
  }
  // 背刺分三层成簇。根部贴着弧面，肩背向后倒，额头短刺向两侧散。
  // 各簇长度与方向跟着身体走，呼吸、受惊和打滚都不重新随机选点。
  const quillLengths=[1.2,1.68,1.07,1.43,1.75,1.1,1.55,1.29,1.25,1.81,1.14];
  function quillCoat(b,C,g,cx,cy,rx,ry,curl,roll=0) {
    const f=g.f,x=2*cx,y=2*cy,w=2*rx,h=2*ry;
    const root=tint(C.spine,.32,0),glow=tint(C.spine,.3,1),cream=tint(C.tip,.25,1);
    const quiet=g.lie||g.anim==='sleep',lift=curl?1.25:quiet?.65:g.anim==='jump'||g.anim==='held'?1.23:1;
    ell(b,x,y,w,h,root);
    ell(b,x,y-1,w-.65,h-1,C.spine);
    // 一簇里有一根长刺、一根旁刺，重叠处保留深色轮廓。
    const paint=(px,py,dx,dy,len,band,i)=>{
      const n=Math.max(1,Math.ceil(len)),nx=-dy,ny=dx,tip=band===0||i%3===1?cream:C.tip;
      for(let j=0;j<=n;j++) {
        const u=j/n,tx=Math.round(px+u*dx*len-.5),ty=Math.round(py+u*dy*len-.5);
        if(j<n-1)b.set(tx+nx,ty+ny,j+2===n?glow:root);
        if(band===0&&j<n-1)b.set(tx-nx,ty-ny,j<n*.6?C.spine:glow);
        b.set(tx,ty,j===n?tip:j===n-1?C.tip:j===0?root:C.dark);
      }
    };
    const counts=curl?[17,12,6]:[14,11,7];
    for(let layer=0;layer<3;layer++) {
      const n=counts[layer],inset=layer===0?3.6:layer===1?8.8:12.9;
      for(let i=0;i<n;i++) {
        const m=i+layer*5,r=quillLengths[m%11];
        const t=(i+(layer===1?.4:0)+.24*(r-1.42))/(curl?n:n-1);
        const a=roll+(curl?Math.PI*2*t:Math.PI*(.78+1.32*t)),cs=Math.cos(a),sn=Math.sin(a);
        const bearing=a+(curl?.16:sn*(quiet?.57:.32))+(m%3-1)*.105;
        const px=x+f*cs*(w-inset),py=y+sn*(h-inset);
        const dx=f*Math.cos(bearing),dy=Math.sin(bearing);
        const len=layer===0?3.7+lift*r*1.93:layer===1?3.32+r:2.4+r*.79;
        if(layer===0&&i%3!==2)paint(px+dy*2,py-dx*2,dx,dy,len-1.67,1,m+1);
        paint(px,py,dx,dy,len,layer,m);
      }
    }
  }
  function drawHedgehog(b, p, g) {
    const C = p.pal, f = g.f, anim = g.anim, t = g.t;
    const curl = anim === 'curl' && p.species!=='porcupine';
    const lie = anim === 'sleep' || anim === 'lie';
    if (curl) {
      const cx = 16 + (g.jsk || 0) * 0.5, cy = 21.5, r = 8.4;
      const a=p.rolling?g.f*t*4:0;
      const fine=b.fine;
      if(fine)b.fine=null;
      spikes(b,cx,cy,r+.6,r-.2,C.spine,a,a+Math.PI*2,18);
      ell(b, cx, cy, r, r - 0.6, C.spine);
      if(fine) {
        b.fine=fine;
        quillCoat(fine,C,g,cx,cy,r+.18,r-.38,true,a*f);
        // 缩起来时只在接缝里露出扁扁的小鼻尖，团身滚动时接缝也随身体转。
        const nx=2*cx-Math.sin(a)*7,ny=2*cy+Math.cos(a)*7;
        ell(fine,nx,ny,4.25,3, C.spine);
        ell(fine,nx,ny,3.35,2.35,C.base);
        ell(fine,nx,ny,1.9,1.45,C.nose);
        fine.set(nx-1,ny-1,C.light);
      }
      p.__geo = { kind:'hedgehog', curl:true, a, cx, cy };
      return;
    }
    let [cy, ry, rx] = blobFit(g, p, lie ? 23.6 : 22.4, lie ? 5.6 : 6.4, lie ? 10.4 : 9.4);
    const long=p.species==='porcupine';
    const cx = 16 - f * 0.8 + (g.jsk || 0) * 0.4 + (g.swing||0)*.58;
    let hx = 16 + f * 1.4 + (g.jsk || 0) * 0.7, hy = lie ? 21 : g.anim === 'held' ? 12 : 17.4;
    if(long){
      hx+=f*1.3;hy+=lie?0:.8;
      if(g.flop){
        hx+=3.57*f*g.flop;hy+=1.56*g.flop;
        ry+=1.13*g.flop;cy=29.12-ry;g.by=cy;
      }
    }
    if(g.shortLeg){
      const {lift,lead,run}=g.shortLeg;
      cy-=1.43+lift*.94;ry-=1;
      if(run){rx+=.64;ry-=.3;cy+=.38;}
      hx+=f*(long?1.43:run?2.71:2.04);
      hy+=1.47+(run?.86:0)-lift*.56+lead;
      scurryFeet(b,C,g);
    }
    hx+=g.swayX*.8-g.wash*.53*f;
    hy+=g.dip*.7-g.inhale*.45+g.wash*.58;
    if(g.bow){
      const {low,press,reach,lift}=g.bow;
      hx+=f*(2.22*reach+.5*lift);hy+=3.6*low+1.85*press-1.92*lift;
      cy+=1.2*low-.62*press-.7*lift;ry-=.8*low-.53*press-.56*lift;rx+=low-.45*press;
    }
    if(anim==='eat') {hx+=f*(g.bite*.7);hy+=1.6+g.bite*.8;}
    if (g.jsy && anim !== 'held') hy = 29.5 - (29.5 - hy) * g.jsy;
    // 刺：一个圆圆的大“刺帽”罩在背上，边缘一圈尖尖
    const sy = cy - (long?1.6:2.8), srx = rx + (long ? .7 : 2.4), sry = ry + (long?1.4:3.2);
    const fine=b.fine;
    if(fine)b.fine=null;
    if (long) longQuills(b,C,g,cx,cy,p);
    else spikes(b, cx, sy, srx + 0.6, sry + 0.4, C.spine, Math.PI * 0.92, Math.PI * 2.08, 12);
    ell(b, cx, sy, srx, sry, C.spine);
    if(fine) {
      b.fine=fine;
      if(long) {
        ell(fine,cx*2,sy*2,srx*2,sry*2,C.spine);
        quillFan(fine,C,g,cx,cy,p);
      }else quillCoat(fine,C,g,cx,sy,srx,sry,false);
    }
    // 肚皮
    ell(b, cx + f * 0.6, cy + 2.4, rx - 2.2, ry - 2.6, C.base);
    if(fine) {
      const belly=2*(cx+f*.62),low=2*(cy+2.4);
      ell(fine,belly,low+1,(rx-3.12)*2,(ry-3.3)*2,tint(C.base,.24,1),true);
      // 柔软的前掌收在胸口两边。敲键盘或吃东西时交给对应动作接管。
      if(!lie&&!g.keys&&!g.shortLeg&&anim!=='eat')for(const d of [-1,1]){
        const v=Math.round(low-1.82-(d<0?g.pawL:g.pawR));
        const u=Math.round(belly+d*9.2-(v-low)*f*.19);
        const sleeve=tint(C.paw,.26,0);
        // 小臂外侧埋进刺衣下方，爪尖从体侧探出。
        ell(fine,u+2.4*d,v-1.14,3.96,4.32,sleeve);
        ell(fine,u+1.6*d,v-1.51,3.42,3.12,C.base);
        ell(fine,u,v+.51,3.49,2.99,sleeve);
        ell(fine,u,v,3.05,2.41,C.paw);
        rect(fine,u-2,v-2,2,1,C.light);
        fine.set(u-d,v+1,sleeve);fine.set(u+d,v+1,sleeve);
      }
    }
    // 小圆耳朵
    ell(b, hx - 5.2, hy - 3.2, 1.5, 1.4, C.base); ell(b, hx + 5.2, hy - 3.2, 1.5, 1.4, C.base);
    // 脸 + 小尖嘴
    ell(b, hx, hy + 0.8, 6.4, 4.9, C.base);
    ell(b, hx + f * 0.4, hy + 3.2, 2.6, 1.8, C.base);
    // 额头上的刘海（几根短刺垂下来）
    for (const k of [-1.5, 0, 1.5]) { const x = hx + k * 1.6; poly(b, [[x - 1, hy - 4.4], [x + 1, hy - 4.4], [x, hy - 3.2]], C.spine); }
    if (!lie && !g.keys&&!g.shortLeg) {
      for (const d of [-1,1]) {
        const y=Math.round(cy+ry-1)-(d<0?g.pawL:g.pawR);
        const x=Math.round(cx+d*3.8+(g.swing||0)*.35);
        rect(b,x-1,y,3,2,C.paw); b.set(x-1,y,C.light);
      }
    }
    p.__geo = { kind:'hedgehog', cx, cy, hx, hy, lie, long, sy, srx, sry, hatX:hx, hatY:sy-sry+6 };
  }
  function spikes(b, cx, cy, rx, ry, col, a0, a1, n) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      const ox = Math.cos(a) * 2.2, oy = Math.sin(a) * 2.2;
      const nx = -Math.sin(a) * 1.3, ny = Math.cos(a) * 1.3;
      // 在细稿另画放射状的刺。小图的尖端连接到毛根，防止斜角落成一颗浮点。
      if(!b.fine)jointLine(b,x-ox*.42,y-oy*.42,x+ox*.63,y+oy*.63,.84,.723,col);
      poly(b, [[x - nx - ox, y - ny - oy], [x + ox, y + oy], [x + nx - ox, y + ny - oy]], col);
    }
  }

  // 眼眶、瞳孔和高光分三层。较大的脸多给一行纵向空间，俯看键盘和抬头注视有不同的落点。
  const PUPIL = '#12111b', GLINT = '#98c9ef', WHITE = '#ffffff';
  function blinkEyes(kind, remaining) {
    if (!(remaining > 0) || !['open','wide','angry'].includes(kind)) return kind;
    return remaining > .09 || remaining < .035 ? 'blink' : 'closed';
  }
  function lidColor(fur) {
    const n = parseInt((fur || WHITE).slice(1),16);
    return 3 * (n >> 16) + 6 * ((n >> 8) & 255) + (n & 255) < 820 ? '#e5cbb4' : K;
  }
  // 眼白留出完整的月牙，瞳孔、虹膜和两处反光一起移动。上下眼睑各占半格。
  function miniEye(b,cx,cy,kind,look,left,C,lid,top,bottom){
    const f=b.fine,x=cx*2+1,y=cy*2+1,inward=left?1:-1;
    const row=(v,l,w,c)=>{for(let j=0;j<w;j++)f.set(x+l+j,v,c);};
    if(kind==='happy'||kind==='closed'){
      const sign=kind==='happy'?1:-1;
      row(y-2*sign,-2,4,lid);row(y-sign,-3,6,lid);
      row(y,-4,2,lid);row(y,2,2,lid);
      row(y+sign,-5,2,lid);row(y+sign,3,2,lid);
      if(sign>0)row(y+2,inward>0?4:-5,1,lid);
      return true;
    }
    if(!['open','wide','blink','sleepy','angry','sad'].includes(kind))return false;
    const shut=kind==='blink'||kind==='sleepy',high=top*2,end=bottom*2+1;
    const height=end-high+1,dark=C.pupil||PUPIL,white=C.eyeWhite||WHITE;
    const lower=tint(lid,.413,1),shade=tint(white,.137,0);
    // 外眼角圆，眼睛上缘重一点，下缘留亮。眉眼不贴成一整块。
    row(high-2,-2,4,lid);row(high-1,-3,6,lid);
    for(let j=high;j<=end;j++){
      const k=Math.min(j-high,end-j);
      const w=k===0?3:4;
      row(j,-w,w*2,j===high?shade:white);
      const side=j<high+2?lid:lower;
      f.set(x-w-1,j,side);f.set(x+w,j,side);
      if(j===high){f.set(x-3,j,lid);f.set(x+2,j,lid);}
    }
    row(end+1,-3,6,lower);
    const [dx,dy]=look,s=dx<-.3?-1:dx>.3?1:inward;
    const iris=shut?4:height===6?6:7;
    const ix=x-3+(s>0?1:-1),iy=shut?high:high+Math.max(0,Math.min(height-iris,Math.round((height-iris)*(.46+.76*dy))));
    for(let j=0;j<iris;j++)for(let i=0;i<6;i++){
      if((j===0||j===iris-1)&&(i===0||i===5))continue;
      if((i===0&&s<0||i===5&&s>0)&&(j===1||j===iris-2))continue;
      f.set(ix+i,iy+j,j===iris-1?'#554761':dark);
    }
    const shine=ix+1;
    f.set(shine,iy+1,GLINT);f.set(shine+1,iy+1,'#fffef3');
    f.set(shine+1,iy+2,GLINT);
    if(!shut){
      f.set(shine,iy+2,white);f.set(ix+4,iy+iris-2,'#bcaaca');
      f.set(ix+3,iy+iris-1,'#7c6687');
    }
    if(kind==='angry'||kind==='sad'){
      for(let i=-3;i<=3;i++){
        const x1=x+(inward>0?i-1:-i);
        const v=high-2+Math.round(i*(kind==='sad'?-.4:.48));
        f.set(x1,v,lid);f.set(x1,v+1,lid);
      }
      if(kind==='sad')row(end+1,inward>0?-4:2,2,'#7cc8ff');
    }
    if(kind==='wide')row(high-3,-1,2,lower);
    return true;
  }
  function drawEye(b, cx, cy, kind, look, left, C, furCol) {
    if (kind === 'none') return;
    cx = Math.round(cx); cy = Math.round(cy);
    const x0 = cx - 2, y0 = cy - 2, inward = left ? 1 : -1;
    const [lx,ly] = look, lid = lidColor(b.get(cx, cy) || furCol);
    const shut = kind === 'sleepy' || kind === 'blink';
    const tall = !shut && (kind === 'wide' || b.tallEyes);
    const top = cy - (tall ? 2 : shut ? 0 : 1), bottom = cy + 1;
    b.eyes?.push([cx,cy,top-1]);
    const saved=b.fine;
    if(saved&&miniEye(b,cx,cy,kind,look,left,C,lid,top,bottom))b.fine=null;
    switch (kind) {
      case 'open': case 'wide': case 'sleepy': case 'blink': case 'angry': case 'sad': {
        const toward = lx > .32 ? 1 : lx < -.32 ? -1 : inward;
        const x = toward > 0 ? cx : cx-1;
        const y = shut ? cy : ly < -.35 ? top : ly > .52 ? cy : top + 1;
        const high = tall && ly <= .52 && kind !== 'wide';
        const iris = C.pupil || PUPIL, sclera = C.eyeWhite || WHITE;
        // 眼球圆角，暗边留给上睫；虹膜下缘的第二点反光随瞳孔移动。
        const side=lid===K?'#513343':'#756072', fold=lid===K?'#ae7772':'#c29d8f';
        rect(b,cx-1,top,3,bottom-top+1,sclera);
        rect(b,cx-1,top-1,3,1,K);
        for(const d of [-1,1]) {
          rect(b,cx+d*2,top,1,bottom-top,side);
          if(!shut) b.set(cx+d*2,bottom,fold);
          if(kind==='wide') b.set(cx+d*2,cy,'#d6d8d9');
        }
        b.set(cx,cy+2,fold);
        b.set(cx-inward,cy+2,fold);
        if(!shut) b.set(cx+inward,cy+2,fold);
        rect(b,x,y,2,high ? 3 : 2,iris);
        const gleam=cx+toward;
        b.set(gleam,y,GLINT);
        if(high) {
          b.set(gleam,y+2,'#4e405b');
          // 瞳孔两侧留出可读的月牙形眼白。
          b.set(cx-toward,cy+1,'#fffbf0');
        }
        if(tall && ly>.52) b.set(cx,cy-1,'#453045');
        if (shut) {
          // 眼皮盖住上半截，留眼白和一小片反光，闭合的中间帧才画成一条弧。
          b.set(cx+toward,cy+1,sclera);
          b.set(cx-2,cy-1,K); b.set(cx+2,cy-1,K);
        } else if (kind === 'angry') {
          if (gleam !== cx+inward || y !== top) b.set(cx+inward,top,K);
          b.set(cx+2*inward,top,K);
          b.set(cx-2*inward,top-1,K); b.set(cx-2*inward,top-2,lid);
        } else if (kind === 'sad') {
          b.set(cx+inward,top-2,lid); b.set(cx+2*inward,top-2,lid);
          b.set(cx-inward,cy+2,'#7cc8ff'); b.set(cx-inward,cy+3,'#c9eeff');
        } else if (kind === 'wide') {
          // 惊讶时眼睛圆睁、眉峰在中间。仅生气时眉头才向鼻梁压低。
          if(!b.inset){b.set(cx-inward,top-2,lid);b.set(cx,top-2,lid);}
          else b.set(cx,top-2,fold);
        }
        break;
      }
      case 'closed': case 'happy': {
        const happy = kind === 'happy';
        const stroke = (x,y) => b.set(x,y,lidColor(b.get(x,y)||furCol));
        for (let x=cx-1;x<=cx+1;x++) stroke(x,cy+(happy?-1:1));
        stroke(cx-2,cy); stroke(cx+2,cy);
        if (happy) stroke(cx-inward*2,cy+1);
        break;
      }
      case 'heart': {
        const R = '#ff3d6e';
        b.set(x0+1,y0,R); b.set(x0+3,y0,R);
        rect(b,x0,y0+1,5,1,R); rect(b,x0+1,y0+2,3,1,R); b.set(cx,cy+1,R);
        b.set(x0+1,y0+1,'#ffb3c6');
        break;
      }
      case 'dizzy':
        for (const d of [-1,1]) { b.set(cx+d,cy-1,lid); b.set(cx+d,cy+1,lid); }
        b.set(cx,cy,lid);
        break;
      case 'strain':
        for (const d of [-1,1]) rect(b,left ? cx-1 : cx,cy+d,2,1,lid);
        b.set(cx+inward,cy,lid);
        break;
      case 'star': {
        const Y = '#ffcf33';
        b.set(cx,y0,Y); rect(b,cx-1,cy-1,3,2,Y); rect(b,x0,cy-1,5,1,Y);
        b.set(cx-1,cy+1,Y); b.set(cx+1,cy+1,Y);
        break;
      }
    }
    if(saved)b.fine=saved;
  }

  function drawFace(b, p, g, X) {
    const C = p.pal, sp = (X && X.as) || p.species, f = g.f;
    let hx = g.hx, hy = g.hy, gap = 4;
    let fur = C.base;
    if (p.__geo && p.__geo.kind === 'hamster') {
      const q = p.__geo;
      ell(b, (g.flop?g.bx:16)+f*.4, q.bodyY + 1.6, q.bodyRX - 3.4, q.bodyRY - 2.6, C.light, true);
      ell(b, q.hx + f * 0.6, q.hy + 3, 5, 2.8, C.light, true);
      if (q.marmot) {
        for (const d of [-1,1]) {
          ell(b,q.hx+d*4.4,q.hy+.2,2.6,3.1,C.dark,true);
          rect(b,q.hx+d*4-.7,q.hy-4,2,1,C.light,true);
        }
        ell(b,q.hx,q.hy+2.7,3.4,2.6,C.light,true);
      } else rect(b, Math.round(q.hx) - 1, Math.round(q.hy - 6.2), 2, 3, C.dark, true);
      if(b.fine)for(const d of [-1,1]){
        const edge=q.hx+d*(q.marmot?5.74:6.15),v=q.hy+2.1;
        const tip=tint(C.inner,.24,1);
        stitch(b.fine,edge,v,edge+d*.86,v-.38,tip);
        stitch(b.fine,edge+d*.63,v+.83,edge+d*1.8,v+.68,tint(C.dark,.15,1),C.base);
        stitch(b.fine,edge+d*.04,v+1.4,edge+d*.98,v+1.95,tint(C.dark,.27,1),C.base);
      }
      const snack=g.anim==='eat'&&(g.drinking||p.mouth==='chew');
      const center=Math.round(q.hx-.4), cy=Math.round(q.hy+5.4-g.bite*.33);
      if(snack) {
        if(g.drinking) {
          rect(b,center-3,cy,7,4,'#385267');rect(b,center-2,cy+4,5,1,'#385267');
          rect(b,center-2,cy+1,5,3,'#69afab');rect(b,center-3,cy,7,1,'#f7cd83');
          b.set(center,cy,'#bef6ef');b.set(center+1,cy+1,'#ffefcc');
        } else {
          ell(b,center+.5,cy+1,2.75,3,'#8e522f');
          ell(b,center+.5,cy+1,1.6,2.7,'#e8a542');
          b.setOn(center-1,cy,'#fff5c7');b.set(center,cy+2,'#cb7138');
        }
      }
      if(!q.lie && !g.keys&&!g.shortLeg)for(const s of [-1,1]) {
        const reach=g.wash&&s===-g.f;
        const x=snack ? center+s*2.6 : reach?q.hx+s*(g.wash+1.6):q.hx+s*(q.marmot?2.8:3.4);
        const y=snack ? cy+1.6 : reach?q.hy+6.8-g.wash*.92:q.bodyY+(q.marmot?.7:-.7)+(p.petting>0?-1:g.fan*.55*s);
        if(q.marmot)ell(b,x+s,y-1.2,1.8,2.9,C.dark,true);
        const paw=C.paw||C.inner;
        ell(b,x,y,2.1,1.9,C.dark,true);
        ell(b,x,y-.4,1.65,1.45,tint(paw,.32,1),true);
        b.setOn(x-.5,y-1,'#fff4da');b.setOn(x+.3,y+.4,tint(paw,.26,0));
        if(b.fine) {
          ell(b.fine,x*2,y*2-.14,2.56,2.22,tint(paw,.31,1),true);
          for(const d of [-1,1])b.fine.setOn(2*x-.5+d,2*y+.58,tint(paw,.27,0));
          stitch(b.fine,x-.83,y-.73,x-.45,y-1.15,C.light);
        }
      }
      hx = q.hx; hy = q.hy - 0.6; gap = q.marmot?3:4;
    }
    if (p.__geo && p.__geo.kind === 'penguin') {
      const q = p.__geo;
      const {fy,hx:face}=q, rim=tint(C.light,.13,0);
      ell(b,q.cx+f*.6,q.cy+3.1,q.rx-2.2,q.ry-3.1-(g.stepBird?g.stepBird.up*.43:0),C.light,true);
      const mask=g.stepBird?face+f*.55:face+f*.8;
      const brow=fy+(g.stepBird ? .23 : 0);
      ell(b,mask-3,brow,3.2,3.4,C.light,true);
      ell(b,mask+3,brow,3.2,3.4,C.light,true);
      ell(b,mask,fy+2,4.8,2,C.light,true);
      if(q.slide){
        const u=q.slide,reach=q.cx-f*(7.49-1.88*u);
        const y=q.cy+1.24+.69*Math.sin(g.t*12.23)*u;
        ell(b,reach,y,1.52+3.55*u,2.15,C.dark,true);
        ell(b,reach+.18*f,y-.58,1.37+3.69*u,1.94,C.base,true);
        if(b.fine)for(let i=0;i<3;i++)stitch(b.fine,reach-f*(2.6-i),y-.25,reach-f*(1.2-i),y+.61,tint(C.base,.31,1),C.base);
      }
      for(const d of [-1,1]){
        const x=face+d*6.3, y=fy+3;
        b.setOn(x,y,C.neck||rim);b.setOn(x-d,y+1,C.neck||rim);
        b.setOn(x-d,y+2,rim);
        if(!q.lie) {
          b.setOn(q.cx+4*d,q.cy+4.5,rim);
          b.setOn(q.cx+4*d,q.cy+5.5,rim);
        }
      }
      if(b.fine&&!q.lie){
        const cold=tint(C.light,.19,0);
        for(const d of [-1,1]) {
          const x=q.cx+d*4.3,y=q.cy+3.6;
          stitch(b.fine,x,y-1.15,x-d*.55,y-.41,cold,C.light);
          stitch(b.fine,x-1.12*d,y+.11,x-d*1.68,y+.51,cold,C.light);
          stitch(b.fine,face+4.9*d,fy+2.73,face+5.6*d,fy+2.4,tint(C.inner,.22,1));
          stitch(b.fine,q.cx+7.49*d,q.cy-.82,q.cx+8.92*d,q.cy+2.94,tint(C.base,.39,1),C.base);
          if(g.stepBird){
            const chest=q.cx+f*.6;
            stitch(b.fine,chest+d*2.8,q.cy+1.21,chest+d*1.89,q.cy+1.74,rim,C.light);
            stitch(b.fine,chest+d*1.89,q.cy+1.74,chest+d*1.29,q.cy+1.33,rim,C.light);
            if(C.baby)for(let j=0;j<2;j++){
              const u=face+d*(1.43+j*1.28);
              stitch(b.fine,u,fy-3.79,u-d*.68,fy-4.66,tint(C.base,.38,1),C.base);
            }
          }
        }
      }
      hx=face;hy=fy+(g.stepBird?1:0);gap=3.6;fur=C.light;
    }
    if (p.__geo && FACES[p.__geo.kind]) { FACES[p.__geo.kind](b, p, g, p.__geo); return; }
    // 眼睛与鼻尖成组摆放，侧面的窄脸只转眼珠，眼眶留在脸内。
    const radius = p.__geo?.kind === 'hamster' ? 8.4 : p.__geo?.kind === 'penguin' ? p.__geo.rx : g.hrx;
    if (radius < 7.3) gap = 3;
    gap = Math.round(gap);
    const cx0 = Math.round(hx - .5 + f * .65);
    const ey = Math.round(hy - 0.2);
    const look = p.look || [0, 0];
    const lx = !(g.stepBird&&sp==='penguin')&&radius >= gap + 4 && sp !== 'crab' ? lookX(p) : 0;
    if (sp === 'cat' && C.pattern === 'point') fur = C.dark;
    if (sp === 'rabbit' && C.pattern === 'dutch') fur = C.base;
    const eyes = p.eyes || 'open';
    const e1 = cx0 - gap, e2 = cx0 + gap;
    const eyeY = ['pig','capybara','cow','hippo'].includes(sp) ? ey - 1 : ey;
    drawEye(b, e1 + lx, eyeY, eyes, look, true, C, fur);
    drawEye(b, e2 + lx, eyeY, eyes, look, false, C, fur);
    if (sp==='dog' && C.brows && eyes==='open') {
      for(const ex of [e1,e2]) rect(b,ex+lx-1,eyeY-(b.tallEyes?4:3),2,1,C.brows,true);
    }
    if (sp === 'capybara' && eyes === 'open') {
      for (const ex of [e1,e2]) rect(b,ex+lx-2,eyeY-2,5,1,C.dark);
    }

    if (!p.blush && !p.back && eyes==='open' && ['cat','fox','dog','rabbit','hamster','penguin'].includes(sp)) {
      const rose=tint(C.inner||'#ff9495',.14,1);
      for(const d of [-1,1]) {
        const x=(d<0?e1:e2)+lx+d;
        b.setOn(x,ey+3,rose);b.setOn(x+d,ey+3,tint(rose,.28,1));
      }
    }
    if (p.blush) {
      const BL = '#ff8fa8';
      b.setOn(e1 - 2 + lx, ey + 3, BL); b.setOn(e1 - 1 + lx, ey + 3, BL);
      b.setOn(e2 + 2 + lx, ey + 3, BL); b.setOn(e2 + 1 + lx, ey + 3, BL);
    }

    const mx = cx0 + lx, my = ey + 3;
    const M = lidColor(b.get(mx,my) || fur);
    if (sp === 'penguin') {
      rect(b, mx - 1, my - 1, 3, 1, C.nose); b.set(mx, my, C.nose);
      if (p.mouth === 'open' || p.mouth === 'yawn') { b.set(mx - 1, my, '#a0402a'); b.set(mx + 1, my, '#a0402a'); }
      return;
    }
    const nose = M !== K && lidColor(C.nose) !== K ? tint(C.nose,.52,1) : C.nose;
    if (X && X.mouth && X.mouth(b, p, g, HP, mx, my)) return;
    if (sp === 'pig') {
      ell(b,mx+.5,my+.35,3.75,2.2,tint(nose,.34,0),true);
      ell(b,mx+.5,my+.05,3.25,1.9,nose,true);
      rect(b,mx-1,my-2,3,1,tint(nose,.48,1),true);
      for(const s of [-1,1])rect(b,mx+s,my,1,2,tint(C.inner,.55,0));
      if (p.mouth === 'open' || p.mouth === 'yawn') rect(b, mx - 1, my + 3, 3, 2, '#6e2434');
      else if (p.mouth === 'chew') { if (Math.floor((p.t || 0) * 10) % 2) rect(b, mx - 1, my + 3, 3, 1, K); else { b.set(mx - 1, my + 3, K); b.set(mx + 1, my + 3, K); } }
      else if (p.mouth === 'tongue') { b.set(mx, my + 3, '#ff6f8a'); b.set(mx + 1, my + 3, '#ff8fa0'); }
      else if (p.mouth !== 'none') { b.set(mx - 1, my + 3, K); b.set(mx, my + 3, K); b.set(mx + 1, my + 3, K); }
      return;
    }
    if (sp === 'capybara') {
      ell(b, mx + 0.5, my + 0.6, 5.2, 3.2, C.light, true);
      for(const s of [-1,1]) {
        rect(b,mx+s*2-1,my-1,2,1,nose);
        b.setOn(mx+s*4,my+1,C.dark);b.setOn(mx+s*3,my+2,C.dark);
      }
      rect(b,mx-2,my-2,5,1,C.dark,true);b.setOn(mx-1,my-2,tint(C.dark,.42,1));
      if (p.mouth === 'open' || p.mouth === 'yawn') rect(b, mx, my + 1, 2, 2, '#6e2434');
      else if (p.mouth === 'chew') { const c = Math.floor((p.t || 0) * 8) % 2; b.set(mx, my + 1 + c, K); b.set(mx + 1, my + 1 + c, K); }
      else if (p.mouth !== 'none') { b.set(mx, my + 1, K); b.set(mx + 1, my + 1, K); }
      return;
    }
    const fine=b.fine;
    if(fine&&['dog','fox','cat','rabbit'].includes(sp)) {
      miniMuzzle(fine,mx*2+1,my*2,nose,M,sp,g,p);
      b.fine=null;
    }
    if (sp === 'dog' || sp === 'fox') { b.set(mx - 1, my - 1, tint(nose,.33,1)); b.set(mx, my - 1, nose); b.set(mx + 1, my - 1, nose); b.set(mx, my, nose); }
    else if (sp === 'dragon') { b.set(mx - 1, my - 1, C.nose); b.set(mx + 1, my - 1, C.nose); }
    else if(sp==='cat'||sp==='rabbit') {
      b.set(mx-1,my-1,tint(nose,.31,1));b.set(mx,my-1,nose);b.set(mx+1,my-1,nose);
      b.set(mx,my,tint(nose,.32,0));
    } else b.set(mx, my - 1, nose);
    const dy = sp==='dog'||sp==='fox'||sp==='cat'||sp==='rabbit'?1:0;
    switch (p.mouth || 'w') {
      case 'w':
        b.set(mx - 1, my + dy, M); b.set(mx + 1, my + dy, M);
        if(sp==='cat') {
          for(const d of [-1,1]) b.set(mx+2*d,my,M);
        }
        if(sp==='rabbit' && !g.lie && Math.sin(g.t*9)>.6) b.setOn(mx,my+2,'#fffde8');
        break;
      case 'smile':
        b.set(mx - 2, my + dy, M); b.set(mx - 1, my + 1 + dy, M); b.set(mx, my + 1 + dy, M); b.set(mx + 1, my + 1 + dy, M); b.set(mx + 2, my + dy, M);
        break;
      case 'open':
        rect(b, mx - 1, my + dy, 3, 2, '#6e2434'); b.set(mx, my + 1 + dy, '#ff8fa0');
        break;
      case 'o':
        b.set(mx, my + 1 + dy, M);
        break;
      case 'frown':
        b.set(mx - 1, my + 1 + dy, M); b.set(mx, my + dy, M); b.set(mx + 1, my + 1 + dy, M);
        break;
      case 'chew': {
        const c = Math.floor((p.t || 0) * 10) % 2;
        if (c) { b.set(mx - 1, my + dy, M); b.set(mx, my + dy, M); b.set(mx + 1, my + dy, M); }
        else { b.set(mx - 1, my + dy, M); b.set(mx + 1, my + dy, M); }
        break;
      }
      case 'yawn':
        rect(b, mx - 1, my + dy, 3, 3, '#6e2434'); b.set(mx, my + 2 + dy, '#ff8fa0');
        break;
      case 'tongue':
        b.set(mx - 1, my + dy, M); b.set(mx + 1, my + dy, M);
        b.set(mx, my + 1 + dy, '#ff6f8a'); b.set(mx + 1, my + 1 + dy, '#ff8fa0');
        break;
      case 'none':
        break;
    }
    if(fine)b.fine=fine;
  }

  // 鼻尖在中线上，鼻下连到两个嘴角。嘴型变化时保留鼻尖的一点亮色。
  function miniMuzzle(f,x,y,nose,ink,sp,g,p) {
    const dog=sp==='dog'||sp==='fox',tooth=sp==='rabbit'&&!g.lie&&Math.sin(g.t*9)>.6;
    const shade=tint(nose,.32,0),light=tint(nose,.48,1);
    const row=(dx,dy,w,col=ink)=>rect(f,x+dx,y+dy,w,1,col);
    const mouth=p.mouth||'w';
    row(-2,-2,4,nose);row(-2,-1,4,shade);
    if(dog){row(-3,-1,6,nose);row(-2,0,4,shade);}
    row(-1,0,2,shade);row(-2,-2,dog?2:1,light);
    if(mouth==='none')return;
    const tongue=mouth==='tongue',chew=mouth==='chew';
    if(mouth==='w'||tongue||chew) {
      if(tongue) {
        row(-2,2,4,'#7e3947');row(-2,3,4,'#e96981');
        row(-1,4,2,'#ff99a0');
      } else if(tooth){row(-2,3,4,'#c5a494');row(-1,3,2,'#fffde8');}
      if(chew&&(Math.floor((p.t||0)*10)&1)){row(-2,2,4);return;}
      row(-1,1,2,ink);row(-3,2,2);row(1,2,2);
      if(sp==='cat'||sp==='fox'){row(-4,1,1);row(3,1,1);}
    } else if(mouth==='smile') {
      row(-4,1,1);row(3,1,1);row(-3,2,6);row(-2,3,4);
    } else if(mouth==='frown') {
      row(-2,2,4);row(-3,3,1);row(2,3,1);
    } else if(mouth==='o') {
      row(-1,2,2);row(-1,3,2);
    } else if(mouth==='open'||mouth==='yawn') {
      const w=mouth==='open'?2:3;
      rect(f,x-w,y+2,w*2,w,'#6e2434');
      row(1-w,w+1,(w-1)*2,'#e5647c');
      row(1-w,w+2,(w-1)*2,'#ff9fa2');
    }
  }

  // ---------- 新伙伴们的脸 ----------
  function lookX(p) { return Math.round((p.look || [0, 0])[0] * 0.6); }
  function blushAt(b, x1, x2, y) { const BL = '#ff8fa8'; b.setOn(x1 - 1, y, BL); b.setOn(x1, y, BL); b.setOn(x2, y, BL); b.setOn(x2 + 1, y, BL); }
  const FACES = {
    crab(b,p,g,q) {
      const C=p.pal, mx=Math.round(q.cx-.5+.4*g.f), my=Math.round(q.cy-.7);
      for(const d of [-1,1]) {
        b.setOn(mx+6*d,my-2,C.light); b.setOn(mx+5*d,my-2,C.light);
        b.setOn(mx+6*d,my-1,C.dark);
        if(b.fine){
          stitch(b.fine,q.cx+4.9*d,q.cy+1.8,q.cx+5.9*d,q.cy+1.27,tint(C.dark,.25,1));
          stitch(b.fine,q.cx+4.6*d,q.cy+2.45,q.cx+5.21*d,q.cy+2.29,C.light);
          stitch(b.fine,q.cx+2.65*d,q.cy-3.1,q.cx+3.61*d,q.cy-2.85,tint(C.light,.15,1));
        }
        drawEye(b,mx+4*d,q.ey,p.eyes||'open',p.look||[0,0],d<0,C,C.base);
      }
      if (p.blush) blushAt(b,mx-4,mx+4,my);
      if (p.mouth!=='none') {
        rect(b,mx-1,my,3,1,K); b.set(mx-2,my-1,K); b.set(mx+2,my-1,K);
        if (['open','yawn','chew'].includes(p.mouth)) {
          rect(b,mx-1,my+1,3,1,C.nose); b.set(mx,my+1,C.inner);
        }
      }
    },
    octopus(b,p,g,q) {
      const C=p.pal, mx=Math.round(g.hx-.5+g.f*.4)+lookX(p), ey=Math.round(g.hy), my=ey+4;
      // 前腕从腹下弯到嘴边，翻过来时才露吸盘，后腕留在地上支撑。
      if(q.lift) {
        const f=g.f,tip=g.wash?5:2, y=my+4-q.lift*(g.wash?1.7:1.5);
        for(let i=0;i<=6;i++){
          const r=i/6,x=mx+f*(2+r*(tip-2)+Math.sin(r*Math.PI)*2.3);
          const v=26+r*(y-26);
          rect(b,x-1,v,3,2,C.base);
          b.set(x+f,v,C.dark);
          if(i%2===0)b.set(x-f,v,C.light);
        }
      }
      for (const d of [-1,1]) drawEye(b,mx+4*d,ey,p.eyes||'open',p.look||[0,0],d<0,C,C.base);
      if (p.blush) blushAt(b,mx-4,mx+4,my-1);
      if (p.mouth==='none') return;
      if (p.mouth==='smile') {
        b.set(mx-2,my-1,K); b.set(mx+2,my-1,K); rect(b,mx-1,my,3,1,K);
      } else {
        const open=['open','yawn'].includes(p.mouth)||g.bite===2;
        ell(b,mx+.5,my+.5,open?2.6:1.8,open?2.1:1.8,C.nose);
        b.set(mx,my,C.light);
        if(open) rect(b,mx-1,my+1,3,1,C.inner);
      }
    },
    frog(b, p, g, q) {
      const C = p.pal, lx = lookX(p), eyes = p.eyes || 'open', look = p.look || [0, 0];
      const pulse=q.lie?g.inhale:g.anim==='eat'?g.bite*.5:.5+.5*Math.sin(g.t*4.9)+
        (g.visit?.reach||0)*1.25+(g.visit?.ripple||0)*.72;
      ell(b,q.cx,q.cy+2.8,q.rx-3.6+pulse,q.ry-3.1+pulse,C.light,true);
      // 鼓起的喉囊与撑住地面的指蹼分开画。
      for(const d of [-1,1]) {
        b.setOn(q.cx+4*d,q.cy+2.5,tint(C.light,.22,0));
        if(b.fine) {
          const x=2*(q.cx+d*(q.rx-1.51)),y=(q.cy+.41)*2;
          ell(b.fine,x,y,1.88,1.41,tint(C.base,.26,0),true);
          ell(b.fine,x+.62*d,y-3.78,1.07,1.12,C.light,true);
          ell(b.fine,x+d*3.52,y+3.87,1.62,1.12,tint(C.base,.33,0),true);
          stitch(b.fine,q.cx+3*d,q.cy+1.75,q.cx+2.1*d,q.cy+1.19,tint(C.light,.46,1),C.light);
        }
        if(g.keys||q.lie||g.anim==='held'||g.anim==='jump'||g.anim==='fall')continue;
        const x=Math.round(q.cx+5*d),y=27-(d<0?g.pawL:g.pawR)-(d===g.f?g.wash:0);
        rect(b,x-1,y-1,2,2,C.paw);
        b.set(x-d*2,y+1,C.paw);b.set(x,y+1,C.paw);b.set(x+d*2,y+1,C.paw);
        if(b.fine)for(const i of [-2,0,2]){
          stitch(b.fine,x+.2,y-.35,x+i+.14,y+1.2,tint(C.paw,.18,0));
          ell(b.fine,(x+i)*2+1,y*2+2.75,1.44,1.28,tint(C.paw,.26,1));
        }
        b.set(x,y,tint(C.paw,.38,1));b.set(x-d,y,C.dark);
      }
      if (C.pattern === 'spots') for (const [dx, dy] of [[-6, -1], [5, 0], [-2, 3], [7, 3], [-7, 3], [1, -2]]) { b.setOn(q.cx + dx, q.cy + dy, C.dark); b.setOn(q.cx + dx + 1, q.cy + dy, C.dark); }
      const ey = Math.round(q.eyY);
      drawEye(b, Math.round(q.hx - 5.5), ey, eyes, look, true, C, C.base);
      drawEye(b, Math.round(q.hx + 4.5), ey, eyes, look, false, C, C.base);
      const mx=Math.round(q.hx)+lx,my=ey+5;
      b.setOn(mx-1,my-2,C.dark);b.setOn(mx+1,my-2,C.dark);
      const m = p.mouth || 'w';
      if (m === 'open' || m === 'yawn') { rect(b, mx - 3, my, 7, m === 'yawn' ? 3 : 2, '#6e2434'); b.set(mx, my + 1, '#ff8fa0'); }
      else if (m === 'tongue') { for (let i = -3; i <= 3; i++) b.set(mx + i, my, K); rect(b, mx, my + 1, 2, 2, '#ff6f8a'); }
      else if (m === 'chew') { const c = Math.floor((p.t || 0) * 10) % 2; for (let i = -3; i <= 3; i++) b.set(mx + i, my + (c && Math.abs(i) < 2 ? 1 : 0), K); }
      else if (m === 'frown') { for (let i = -3; i <= 3; i++) b.set(mx + i, my + (Math.abs(i) >= 3 ? 1 : 0), K); }
      else if (m !== 'none') { for (let i = -4; i <= 4; i++) b.set(mx + i, my - (Math.abs(i) >= 4 ? 1 : 0), K); }
      if (p.blush) blushAt(b, mx - 6, mx + 6, my - 1);
    },
    chick(b, p, g, q) {
      const C = p.pal, lx = lookX(p), eyes = p.eyes || 'open', look = p.look || [0, 0];
      ell(b, q.cx, q.cy + 3, q.rx - 2.8, q.ry - 3.4, C.light, true);
      if (!q.bird && !g.keys) {
        for(const d of [-1,1]){
          const lift=g.stepBird?(d<0?g.stepBird.leftWing:g.stepBird.rightWing):0;
          const wing=q.cx+d*(q.rx-.6+lift),h=q.cy+1.4-lift*1.79;
          ell(b,wing,h,1.6,2.4-.22*lift,C.dark,true);
          if(g.stepBird){
            ell(b,wing+d*.21,h-.51,1.51,1.81,tint(C.dark,.51,1),true);
            b.setOn(wing+d,h+.73,C.dark);
          }
        }
      }
      if(b.fine){
        for(const d of [-1,1]) {
          for(let j=0;j<2;j++){
            const x=q.cx+d*(2.43+j*1.35),y=q.cy+3.7-j*.83;
            stitch(b.fine,x-.61,y-.4,x,y+.25,tint(C.light,.18,0),C.light);
            stitch(b.fine,x,y+.25,x+.61,y-.4,tint(C.light,.16,0),C.light);
          }
          if(!q.bird&&!g.keys){
            const lift=g.stepBird?(d<0?g.stepBird.leftWing:g.stepBird.rightWing):0;
            const edge=q.cx+d*(q.rx-.51+lift),h=q.cy-lift*1.79;
            stitch(b.fine,edge,h,edge+.63*d,h+1.55,tint(C.dark,.41,1));
            stitch(b.fine,edge-d*.8,h+1.27,edge-.55*d,h+2.36,tint(C.dark,.33,1));
            if(g.stepBird){
              stitch(b.fine,edge+.68*d,h+.71,edge+1.15*d,h+1.9,C.light);
              stitch(b.fine,edge-.63*d,h-.07,edge+.07*d,h-.59,tint(C.base,.57,1));
              stitch(b.fine,edge+.31*d,h+2.14,edge+.88*d,h+2.41,C.dark);
            }
          }
        }
      }
      const ey = Math.round(q.hy), mx = Math.round(q.hx-.5) + (g.stepBird?0:lx);
      if (q.bird==='parrot') for (const d of [-1,1]) ell(b,mx+d*3+.5,ey+.5,3,3.4,'#efdfc6',true);
      drawEye(b, mx - 3, ey, eyes, look, true, C, C.base);
      drawEye(b, mx + 3, ey, eyes, look, false, C, C.base);
      const my = ey + 3, beak = C.nose, dk = tone(beak, -0.25);
      const open=p.mouth==='open'||p.mouth==='yawn'||(p.mouth==='chew'&&Math.sin(g.t*13)>0);
      if (q.bird==='parrot') {
        rect(b,mx-1,my-1,3,3,K);
        rect(b,mx-1,my-1,3,1,beak); b.set(mx,my,beak); b.set(mx+g.f,my,dk);
        b.set(mx,my+1,dk); b.set(mx-g.f,my+1,open?'#ef7772':K);
      } else {
        const reach=q.bird==='albatross'?4:q.bird==='seagull'?2:1;
        for (let i=-1;i<=reach;i++) {
          b.set(mx+g.f*i,my,beak);
          if (open) b.set(mx+g.f*i,my+1,'#6e2434');
          if (i>=0 && i<reach) b.set(mx+g.f*i,my+(open?2:1),dk);
        }
        if (q.bird) b.set(mx+g.f*reach,my+1,q.bird==='seagull'?'#ee6743':'#d3746a');
        if(q.bird==='albatross'&&b.fine){
          const sub=b.fine,d=g.f,u=mx*2+(d>0?0:1),v=my*2;
          // 粉橙色的喙鞘在末端下弯。日常和张嘴共用同一条嘴缝，保留海鸥的短直喙。
          const bone=tint(beak,.51,1),coral='#cc786a',edge=tint(beak,.44,0);
          for(let i=-2;i<=9;i++){
            const x=u+d*i,top=v-(i>=-1&&i<7?1:0);
            sub.set(x,top,i<0?dk:i<6?bone:beak);
            sub.set(x,v+1,i>=7?coral:beak);
            sub.set(x,v+2,i<7?edge:coral);
            if(i<7)sub.set(x,v+(open?5:3),i<0?dk:i>4?coral:dk);
          }
          sub.set(u+d*3,v,edge);sub.set(u+d*8,v,tint(beak,.28,1));
          sub.set(u+d*10,v+1,coral);
          sub.set(u+d*9,v+3,edge);sub.set(u+d*8,v+3,coral);sub.set(u+d*8,v+4,edge);
          sub.set(u+d*7,v+4,coral);
        }
      }
      if (p.blush) blushAt(b, mx - 5, mx + 5, my);
    },
    duck(b, p, g, q) {
      const C = p.pal, lx = lookX(p), eyes = p.eyes || 'open', look = p.look || [0, 0];
      const f = g.f;
      if(!g.keys&&!q.fly){
        const wing=g.stepBird,x=q.cx-f*(1.7+(wing ? .43*wing.lag : 0));
        const y=q.by-.4-(wing ? .39*wing.slip+.64*wing.peek+.54*wing.stretch : g.wash?g.wash*.5:0);
        const shade=tint(C.dark,.14,0), tip=C.ring?'#505972':shade;
        ell(b,x,y,q.brx-3.8,q.bry-2.2,shade,true);
        ell(b,x+.2*f,y-.75,q.brx-4.1,q.bry-2.47,C.dark,true);
        if(wing){
          // 羽肩盖住次级飞羽的根部，尾侧两根长羽随折翼开合，保留绿头鸭的一道翼镜。
          const shoulder=tint(C.dark,.38,1),fold=y-.65*wing.lag;
          ell(b,x+f*1.3,y-.96,3.87,1.93,shoulder,true);
          for(let k=0;k<2;k++){
            const u=x-f*(4.35+.81*k),v=fold+.68-1.01*k;
            ell(b,u,v,2.05,.86,k?C.dark:tip,true);
            if(b.fine){
              stitch(b.fine,u-1.55*f,v-.31,u-.17*f,v+.1,shoulder);
              stitch(b.fine,u-.17*f,v+.1,u+.94*f,v-.22,shoulder);
            }
          }
        }
        for(let i=0;i<3;i++){
          const ax=x-f*(i*2-1),ay=y+.75-i*.4;
          b.setOn(ax,ay,C.base);b.setOn(ax-f,ay-1,C.light);
          b.setOn(ax-f,ay+1,tip);
        }
        if(C.ring)for(let i=0;i<3;i++)b.setOn(x-f*(3+i),y+1,C.ring);
        if(b.fine) {
          for(let i=0;i<3;i++) {
            const u=x-f*(i*2-1),v=y+.75-i*.4;
            stitch(b.fine,u+f*.22,v+.19,u-f*.94,v+.62,tint(tip,.18,1));
            stitch(b.fine,u-f*.94,v+.62,u-f*1.54,v-.51,tip);
            stitch(b.fine,u+.6*f,v-.69,u-f*.52,v-.31,tint(C.light,.52,1));
          }
        }
      }
      if (C.ring) for (let i = -3; i <= 3; i++) b.setOn(Math.round(q.hx) + i, Math.round(q.hy) + 6, C.ring);
      const ey = Math.round(q.hy - 0.8), mx = Math.round(q.hx) + (g.stepBird?0:lx);
      const fur = C.head || C.base;
      drawEye(b, mx - 3, ey, eyes, look, true, C, fur);
      drawEye(b, mx + 3, ey, eyes, look, false, C, fur);
      const my = ey + 4, beak = C.nose;
      const open = p.mouth === 'open' || p.mouth === 'yawn' || (p.mouth === 'chew' && Math.floor((p.t || 0) * 8) % 2);
      ell(b, mx + 0.5, my + 0.4, 3.8, open ? 2.2 : 1.7, beak);
      b.set(mx - 1, my - 1, tone(beak, -0.3)); b.set(mx + 2, my - 1, tone(beak, -0.3));
      if (open) rect(b, mx - 2, my + 1, 6, 1, '#6e2434');
      else rect(b,mx-2,my+1,5,1,tint(beak,.28,0));
      b.set(mx-2,my,tint(beak,.36,1));
      if(g.stepBird&&b.fine){
        stitch(b.fine,mx-2.17,my-.49,mx-1.57,my-.77,tint(beak,.54,1));
        stitch(b.fine,mx-.52,my+.26,mx+1.27,my+.17,tint(beak,.3,1));
        stitch(b.fine,mx+2.24,my+.88,mx+3.34,my+.43,tint(beak,.16,0));
      }
      if (p.blush) blushAt(b, mx - 5, mx + 6, my - 1);
    },
    hedgehog(b, p, g, q) {
      const C = p.pal;
      // 刺的质感：一点深色、一点浅色尖
      // 刺的纹理：从刺帽中心放射出去的深色条纹 + 外缘浅色刺尖
      const ox = q.cx != null ? q.cx : 16, oy = q.sy != null ? q.sy : (q.cy || 20), R = q.srx || 9;
      if (!q.long) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
        if (b.raw(x, y) !== C.spine) continue;
        const dx = x + 0.5 - b.inset - ox, dy = y + 0.5 - b.ty - oy, d = Math.hypot(dx / (R + 1), dy / ((q.sry || R) + 1));
        const band = Math.floor((Math.atan2(dy, dx) + 4 - (q.a||0)) * 6) % 4;
        if (d > 0.93) b.d[y * b.w + x] = C.tip;
        else if (band === 0 && d > 0.5) b.d[y * b.w + x] = C.dark;
      }
      if (q.curl) {
        const fine=b.fine,cx=Math.round(q.cx),cy=Math.round(q.cy);
        if(fine)b.fine=null;
        b.set(cx-2,cy+4,K);b.set(cx+2,cy+4,K);b.set(cx,cy+6,C.nose);
        if(fine)b.fine=fine;
        return;
      }
      const lx = lookX(p), eyes = p.eyes || 'open', look = p.look || [0, 0];
      const ey = Math.round(q.hy - 0.8), mx = Math.round(q.hx) + lx;
      const fine=b.fine;
      if(fine){
        for(const d of [-1,1]) {
          const u=Math.round(2*q.hx+d*10.72),v=Math.round(2*q.hy-6.43);
          ell(fine,u,v,4.25,4.4,C.dark);
          ell(fine,u,v,3.22,3.52,C.base);
          ell(fine,u+d*.55,v+.41,2.21,2.19,tint(C.inner,.23,0));
          ell(fine,u,v+1,1.71,1.65,C.inner);
          rect(fine,u-2,v-3,2,1,C.light);
          // 脸颊的绒毛在刺帽边缘翻出一小撮，奶油色的鼻梁向下收尖。
          const cheek=2*q.hx+d*10.4;
          poly(fine,[[cheek,2*ey+1],[cheek+d*3.45,2*ey+5.4],[cheek-d*3.3,2*ey+7.8]],C.base,true);
          if(!p.blush)rect(fine,2*mx+d*10-1,2*ey+5,3,1,C.inner,true);
        }
        poly(fine,[[2*mx-1,2*ey+1],[2*mx+3,2*ey+1],[2*mx+5,2*ey+6],[2*mx-3,2*ey+6]],C.light,true);
        b.fine=null;
      }
      ell(b,mx+.6,ey+3.4,3.6,2.2,C.light,true);
      b.setOn(Math.round(q.hx - 5.2), Math.round(q.hy - 3.2), C.inner); b.setOn(Math.round(q.hx + 5.2), Math.round(q.hy - 3.2), C.inner);
      if(fine){
        b.fine=fine;
        ell(fine,2*mx+1,2*ey+7.75,6.25,4.27,C.light,true);
      }
      drawEye(b, mx - 3, ey, eyes, look, true, C, C.base);
      drawEye(b, mx + 3, ey, eyes, look, false, C, C.base);
      const my = ey + 4;
      if(fine) {
        const up=Math.round((g.sniff||0)*1.43);
        const u=2*mx+1+g.f*up,v=2*my-up;
        ell(fine,u,v-.53,2.72+.35*up,2.04,C.nose);
        rect(fine,u-2,v-2,2,1,tint(C.nose,.6,1));
        fine.set(u-2,v-1,C.light);
        if(p.mouth==='open'||p.mouth==='yawn')ell(fine,u,v+3,2,2,'#6e2434');
        else if(p.mouth==='tongue')ell(fine,u,v+3,2,1.66,'#ff8392');
        else if(p.mouth!=='none')for(const d of [-1,1]) {
          fine.set(u+d*2-(d>0?1:0),v+2,K);
          fine.set(u+d*3-(d>0?1:0),v+2,K);fine.set(u+d*4-(d>0?1:0),v+1,K);
        }
        if(p.blush)blushAt(b,mx-5,mx+5,my-1);
        b.fine=null;
      }
      rect(b, mx, my, 2, 1, C.nose); b.set(mx, my - 1, C.nose); b.set(mx + 1, my - 1, '#5a4a50');
      if (p.mouth === 'open' || p.mouth === 'yawn') rect(b, mx, my + 1, 2, 2, '#6e2434');
      else if (p.mouth === 'tongue') { b.set(mx, my + 1, '#ff6f8a'); }
      else if (p.mouth !== 'none') { b.set(mx - 1, my + 1, K); b.set(mx + 2, my + 1, K); }
      if (p.blush&&!fine) blushAt(b, mx - 5, mx + 6, my);
      if(fine)b.fine=fine;
    },
  };

  function drawHat(b, hat, hx, hy, f) {
    const top = Math.round(hy - 7);
    const x = Math.round(hx);
    if (hat === 'santa') {
      poly(b, [[x - 5, top + 2], [x + 4 - f, top - 5], [x + 5, top + 2]], '#d93545');
      rect(b, x - 5, top + 1, 11, 2, '#ffffff');
      ell(b, x + 4.5 - f, top - 5, 1.3, 1.3, '#ffffff');
    } else if (hat === 'party') {
      poly(b, [[x - 3, top + 2], [x, top - 6], [x + 3, top + 2]], '#ffcf33');
      b.set(x - 1, top - 1, '#231c20'); b.set(x + 1, top, '#231c20'); b.set(x, top - 3, '#231c20');
      ell(b, x + 0.5, top - 6, 1.2, 1.2, '#ff3d6e');
    } else if (hat === 'pumpkin') {
      ell(b, x + 0.5, top, 4.5, 2.8, '#f2832a');
      rect(b, x - 1, top - 1, 1, 3, '#c9601a'); rect(b, x + 2, top - 1, 1, 3, '#c9601a');
      rect(b, x, top - 4, 2, 2, '#4f8a3a');
    } else if (hat === 'red') {
      ell(b, x + 0.5, top + 1, 4, 2, '#d93545');
      b.set(x, top - 1, '#ffcf33'); b.set(x + 1, top - 1, '#ffcf33');
    } else if (hat === 'glasses') {
      if (b.eyes?.length) {
        const bronze = '#784533', shade = '#482e39', gleam = '#f9c173';
        for (const [ex,ey,upper] of b.eyes) {
          const t = Math.min(upper,ey-2);
          rect(b,ex-1,t,3,1,shade);
          for (const d of [-2,2]) rect(b,ex+d,t+1,1,ey+1-t,bronze);
          b.set(ex-2,t+1,gleam); b.set(ex+2,ey+1,shade);
          rect(b,ex-1,ey+2,3,1,bronze); b.set(ex-1,ey+2,gleam);
        }
        const [a,z] = b.eyes;
        if (z) rect(b,a[0]+2,a[1],z[0]-a[0]-3,1,shade);
        else rect(b,a[0]-(f>0?4:-2),a[1],3,1,shade);
        return;
      }
      const y = Math.round(hy - 0.2) - 2;
      for (const dx of [-7, 1]) { rect(b, x + dx + f, y - 1, 6, 1, '#231c20'); }
      rect(b, x - 1 + f, y - 1, 2, 1, '#231c20');
    } else if (hat === 'crown') {
      rect(b, x - 3, top, 7, 2, '#ffcf33');
      b.set(x - 3, top - 1, '#ffcf33'); b.set(x, top - 2, '#ffcf33'); b.set(x + 3, top - 1, '#ffcf33'); b.set(x, top - 1, '#ffcf33');
      b.set(x, top, '#ff3d6e');
    } else if (hat === 'flower') {
      const fx = x + 5;
      b.set(fx, top + 1, '#ff8fb8'); b.set(fx - 1, top + 2, '#ff8fb8'); b.set(fx + 1, top + 2, '#ff8fb8'); b.set(fx, top + 3, '#ff8fb8'); b.set(fx, top + 2, '#ffcf33');
    } else if (hat === 'yuzu') {
      ell(b, x + 0.5, top + 1.5, 3, 2.6, '#ffb52e'); b.set(x - 1, top, '#ffe08a'); b.set(x, top, '#ffe08a');
      b.set(x + 1, top - 1, '#4f8a3a'); b.set(x + 2, top - 2, '#5fae3c'); b.set(x + 3, top - 2, '#5fae3c');
    } else if (hat === 'straw') {
      // 草帽：宽帽檐 + 红色帽带
      rect(b, x - 6, top + 2, 13, 1, '#d8b060'); rect(b, x - 5, top + 3, 11, 1, '#b88a40');
      ell(b, x + 0.5, top + 0.5, 3.6, 2.2, '#ecc878'); rect(b, x - 3, top + 1, 7, 1, '#d9465a');
      b.set(x - 1, top - 1, '#f6dc98');
    } else if (hat === 'bow') {
      const bx = x + 3;
      rect(b, bx - 3, top + 1, 2, 3, '#ff6f9a'); rect(b, bx + 2, top + 1, 2, 3, '#ff6f9a'); b.set(bx - 3, top + 1, '#ffb0c8'); b.set(bx + 2, top + 1, '#ffb0c8');
      rect(b, bx - 1, top + 2, 3, 1, '#d9466e'); b.set(bx, top + 2, '#ff9ab8');
    } else if (hat === 'beanie') {
      ell(b, x + 0.5, top + 1.5, 4.6, 3, '#5a8ad8'); rect(b, x - 4, top + 2, 10, 2, '#e8eef8');
      for (let i = -3; i <= 4; i += 2) b.set(x + i, top + 2, '#c8d4e8');
      ell(b, x + 0.5, top - 2, 1.4, 1.3, '#ffffff');
    } else if (hat === 'wreath') {
      for (let i = -4; i <= 5; i++) b.set(x + i, top + 2 - (i === -4 || i === 5 ? 0 : 1), '#5aa04e');
      for (const [i, c] of [[-3, '#ff8fb8'], [0, '#ffe27a'], [3, '#ffffff'], [5, '#b08af0']]) { b.set(x + i, top, c); b.set(x + i, top + 1, c); }
    } else if (hat === 'leaf') {
      b.set(x + 4, top + 1, '#e8913a'); b.set(x + 5, top + 1, '#d9662a'); b.set(x + 4, top + 2, '#d9662a'); b.set(x + 6, top, '#8a4a2a');
    }
  }

  // ---------- 小图标（气泡里用） ----------
  const ICONS = {
    heart: ['.rr.rr.', 'rRrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
    zzz: ['kkkk.....', '..k......', '.k..kkk..', 'kkkk..k..', '.....k...', '....kkk..'],
    excl: ['.kk.', '.kk.', '.kk.', '.kk.', '....', '.kk.'],
    q: ['.kkk.', 'k...k', '...k.', '..k..', '.....', '..k..'],
    note: ['...kkk', '...k.k', '...k.k', '...k..', 'kkkk..', 'kkk...'],
    anger: ['r.r.r', '.r.r.', 'rr.rr', '.r.r.', 'r.r.r'],
    sweat: ['..b..', '.bbb.', 'bbBbb', 'bbbbb', '.bbb.'],
    bowl: ['.oooooo.', 'oyyyyyyo', '.oooooo.', '..oooo..'],
    drop: ['...b...', '..bbb..', '.bbbbb.', 'bbBbbbb', 'bbbbbbb', '.bbbbb.'],
    star: ['...y...', '..yyy..', 'yyyyyyy', '.yyyyy.', '.yy.yy.', 'y.....y'],
    ball: ['.rrrr.', 'rWrrrr', 'rrrwrr', 'wwwwww', 'rrrrrr', '.rrrr.'],
    sun: ['y..y..y', '.yyyyy.', '.yyyyy.', 'yyyyyyy', '.yyyyy.', '.yyyyy.', 'y..y..y'],
    moon: ['..yyy', '.yy..', 'yy...', 'yy...', '.yy..', '..yyy'],
    gift: ['.r..r.', '..rr..', 'pppppp', 'pprrpp', 'pprrpp', 'pprrpp'],
    poop: ['...o...', '..ooo..', '.ooooo.', 'ooooooo'],
    cloud: ['..www..', '.wwwww.', 'wwwwwww'],
    fish: ['.bb...b', 'bbbb.bb', 'bkbbbbb', 'bbbb.bb', '.bb...b'],
    bone: ['w.....w', 'ww...ww', '.wwwww.', 'ww...ww', 'w.....w'],
    carrot: ['....gg', '...og.', '..oo..', '.oo...', 'oo....'],
    seed: ['.kk.', 'kwwk', 'kwwk', 'kwwk', '.kk.'],
    berry: ['..g..', '.rrr.', 'rrWrr', 'rrrrr', '.rrr.'],
    chili: ['...g', '..rg', '.rr.', 'rr..', 'r...'],
    cursor: ['k....', 'kk...', 'kwk..', 'kwwk.', 'kwwwk', 'kwkk.', 'k.k..'],
    music: ['..kk', '..k.', '..k.', 'kkk.', 'kkk.'],
    dots: ['.......', '.k.k.k.', '.......'],
    sparkle: ['..y..', '..y..', 'yyWyy', '..y..', '..y..'],
    book: ['oooooo', 'owwwwo', 'owwwwo', 'owwwwo', 'oooooo'],
    sleepy_moon: ['..yy', '.y..', 'y...', 'y...', '.y..', '..yy'],
    leaf: ['...gg', '..ggg', '.ggg.', 'ggg..', 'g....'],
    flower: ['.p.p.', 'ppypp', '.p.p.', '..g..', '.gg..'],
    butterfly: ['p...p', 'pp.pp', '.pkp.', 'pp.pp'],
    friend: ['.k.k.', 'kkkkk', 'kwkwk', 'kkkkk', '.kkk.'],
    egg: ['..ww..', '.wwww.', 'wwwwbw', 'wwbwww', 'wwwwww', '.wwww.'],
    cake: ['..r..', '.www.', 'ppppp', 'wwwww', 'ppppp'],
    fly: ['w...w', 'ww.ww', '.kkk.', '.kkk.'],
    worm: ['..rr..', '.r..r.', 'r....r'],
    corn: ['.g..', 'yyyg', 'yyyy', 'yyyy', '.yy.'],
    bread: ['.oooo.', 'oyyyyo', 'oyyyyo', 'oooooo'],
    apple: ['..g.', '.rr.', 'rrrr', 'rWrr', '.rr.'],
    melon: ['gggggg', 'rrrrrr', 'rkrrkr', '.rrrr.'],
    kelp: ['.g..g.', 'gg.gg.', '.gg.gg', 'gg.gg.', '.gg.g.', '..g...'],
    meat: ['..rrr.', '.rrRrr', 'rrRrrr', 'rrrrr.', 'wwr...', 'ww....'],
    hay: ['y.y.y.', 'yyyyyy', '.oooo.', 'yyyyyy', 'y.y.y.'],
    banana: ['....oy', '...yy.', '..yyy.', 'yyyy..', '.yy...'],
    shrimp: ['..rrr.', '.r...r', 'rRrr..', 'rrRr..', '.rrRr.', '...rr.'],
    yuzu: ['..g.', '.yy.', 'yyyy', 'yyyy', '.yy.'],
    mud: ['.ooo.', 'ooOoo', '.ooo.'],
  };
  const ICOL = { r: '#ff4f7a', R: '#ffb3c6', k: '#3b2a2e', b: '#57b4ff', B: '#d2ecff', o: '#9a6a46', y: '#ffc93c', w: '#ffffff', W: '#ffffff', p: '#b98cff', g: '#5fbf5a' };

  function drawIcon(ctx, name, x, y, s, alpha = 1) {
    const ic = ICONS[name];
    if (!ic) return;
    ctx.globalAlpha = alpha;
    for (let j = 0; j < ic.length; j++)
      for (let i = 0; i < ic[j].length; i++) {
        const ch = ic[j][i];
        if (ch === '.') continue;
        ctx.fillStyle = ICOL[ch] || '#000';
        ctx.fillRect(x + i * s, y + j * s, s, s);
      }
    ctx.globalAlpha = 1;
  }
  function iconSize(name) {
    const ic = ICONS[name];
    return ic ? [ic[0].length, ic.length] : [0, 0];
  }

  // ---------- 物品精灵 ----------
  const ITEM = {
    bowl_food: (lvl) => [
      lvl > 0.66 ? '..yyyyyy..' : '..........',
      lvl > 0.33 ? '.yyyyyyyy.' : '..........',
      lvl > 0.02 ? 'kyyyyyyyyk' : 'k........k',
      'krrrrrrrrk', 'krrRRrrrrk', '.krrrrrrk.', '..kkkkkk..',
    ],
    bowl_water: (lvl) => [
      lvl > 0.5 ? 'kbbbbbbbbk' : 'k........k',
      lvl > 0.02 ? 'kBbbbbbbbk' : 'k........k',
      'kttttttttk', 'kttTTttttk', '.kttttttk.', '..kkkkkk..',
    ],
    bed: () => [
      '...pppppppppp...', '.pppppppppppppp.', 'pPPPPPPPPPPPPPPp', 'pPPPPPPPPPPPPPPp', 'ppppppppppppppp', '.pppppppppppppp.',
    ],
    poop: () => ['...o...', '..ooo..', '.oOooo.', 'ooooooo'],
    ball: () => ['.rrrr.', 'rWrrrr', 'rrrwrr', 'wwwwww', 'rrrrrr', '.rrrr.'],
    treat_fish: () => ['.bb...b', 'bbbb.bb', 'bkbbbbb', 'bbbb.bb', '.bb...b'],
    treat_bone: () => ['w.....w', 'ww...ww', '.wwwww.', 'ww...ww', 'w.....w'],
    treat_carrot: () => ['....gg', '...og.', '..oo..', '.oo...', 'oo....'],
    treat_seed: () => ['.kk.', 'kwwk', 'kwwk', '.kk.'],
    treat_berry: () => ['..g..', '.rrr.', 'rrWrr', '.rrr.'],
    treat_chili: () => ['...g', '..rg', '.rr.', 'rr..'],
    treat_fly: () => ['w...w', 'ww.ww', '.kkk.', '.kkk.'],
    treat_worm: () => ['..pp..', '.p..p.', 'p....p'],
    treat_corn: () => ['.g..', 'yyyg', 'yYyy', 'yyyy', '.yy.'],
    treat_bread: () => ['.oooo.', 'oOOOOo', 'oOOOOo', 'oooooo'],
    treat_apple: () => ['..g.', '.rr.', 'rrrr', 'rWrr', '.rr.'],
    treat_melon: () => ['gggggg', 'rrrrrr', 'rkrrkr', '.rrrr.'],
    treat_meat: () => ['..rrr.', '.rrRrr', 'rrRrrr', 'rrrrr.', 'wwr...', 'ww....'],
    treat_hay: () => ['y.y.y.', 'yyyyyy', '.oooo.', 'yyyyyy', 'y.y.y.'],
    treat_banana: () => ['....oy', '...yy.', '..yyy.', 'yyyy..', '.yy...'],
    treat_kelp: () => ['.g..g.', 'gg.gg.', '.gg.gg', 'gg.gg.', '.gg.g.', '..g...'],
    treat_shrimp: () => ['..rrr.', '.r...r', 'rRrr..', 'rrRr..', '.rrRr.', '...rr.'],
    treat_cake: () => ['..y..', '..r..', '.www.', 'ppppp', 'wwwww', 'ppppp'],
    cake: () => ['..y..y..', '..r..r..', '.wwwwww.', 'pppppppp', 'wwwwwwww', 'pppppppp'],
    cup: () => ['kkkkkk.', 'kwwwwkk', 'kwoowk.k', 'kwwwwkk', '.kkkk..'],
    litter: () => ['kkkkkkkkkkkkkk', 'kbyyyyyyyyyyBk', 'kbbbbbbbbbbbbk', '.kbbbbbbbbbbk.', '..kkkkkkkkkk..'],
    mooncake: () => ['.oooo.', 'oyyyyo', 'oyOOyo', 'oyyyyo', '.oooo.'],
    zongzi: () => ['..g..', '.ggg.', 'gwgwg', 'ggggg'],
    dumpling: () => ['.www.', 'wwwww', 'WwwwW'],
    candy: () => ['p.rrr.p', 'pprrrpp', 'p.rrr.p'],
    cookie: () => ['.ooo.', 'okoOo', 'ooook', '.ooo.'],
    egg: () => ['...ww...', '..wwww..', '.wwwwbw.', '.wwbwwww', 'wwwwwwbw', 'wbwwwwww', '.wwwwww.', '..wwww..'],
    egg_crack: () => ['...ww...', '..wkww..', '.wwkkbw.', '.wwbwkww', 'wwkwwwbw', 'wbwkwwww', '.wwwwww.', '..wwww..'],
    // 桌上仍是小像素画，轮廓、亮色和卷页中的八幅写生一一对应。
    leaf: () => [
      '...........h','.......hhlvh','.....hllyvvh','....hllvYvh.',
      '...hlyvYvvh.','..hvlvYvgh..','..hvvYvvgh..','..hvyvghh...',
      '..hyvhh.....','.chhh.......','c...........'],
    pebble: () => [
      '...kkkhh...','..kcssqsh..','.kcssccsqh.','kcsqcmmcsqh',
      'ksqsmnnsqsh','hnqqcqqssnh','.knnnnsnnh.','..hhkkkhh..'],
    feather: () => [
      '.........jkk','......jjwwjk','.....jwwwwjk','....kwwwwsk.',
      '...kwwwCwsk.','...kwwC.ws..','..k.wCwjs...','..kwCwjk....',
      '.kjCjs......','..os........','.c..........','k...........'],
    flower: () => [
      '...C..CC...','..CPPCPpC..','..CppppRC..','.CprYyrpRC.',
      '.CPryOrppC.','..CCpppCC..','...CPPRC...','.hlhCC..hh.',
      '..hlvh.hlh.','....hvhvh..','.....vh....','.....h.....'],
    shell: () => [
      '....o.oo....','..ooYooYo...','.oPYqYqqYoo.','oYrqYpYqYpYo',
      'oPrYrqrYrYro','.ocPrYrPrPo.','..oPrPqPrc..','...oPPPro...',
      '..oPooooPo..','..oo....oo..'],
    starfrag: () => [
      '.....o.....','.Y...o...Y.','....oyO....','....oYO....',
      '..ooYWyoo..','ooyYwWyyyoo','..ooYYOoo..','....oyO....',
      '....oOo....','.Y...o...Y.','.....o.....'],
    acorn: () => [
      '.......c...','.....cc....','...kocok...','..kocYoco..',
      '.kcoOocOck.','.kccocccck.','.kooccoook.','..kqYYOoc..',
      '..kqOYOcc..','...kOOck...','....kck....','.....k.....'],
    button: () => [
      '...KKKk...','..KPppRK..','.KPRRRrrK.','KPRKKRKKrK',
      'KPRKwRKKrK','KRRRRKRRrK','KrRKKRKKrK','.KrrRRrrK.',
      '..KrrrKK..','...kkk....'],
  };
  const ITEMCOL = Object.assign({}, ICOL, { Y: '#fff0a0', t: '#7aa7c7', T: '#c7e3f5', P: '#ffd0e4', O: '#c08a5e', s: '#9a9aa6', S: '#d0d0da' });
  ITEMCOL.p = '#e88db4';
  const GIFTCOL = { k:'#473847',K:'#6f353b',c:'#734936',C:'#985556',o:'#a46635',O:'#cf8b47',
    Y:'#ffe5a4',y:'#eeb456',h:'#424b38',v:'#809155',g:'#566d46',l:'#c3ba6a',q:'#f3d2aa',w:'#fff9e4',
    W:'#fff0c7',j:'#bcc6ba',m:'#8c9da0',s:'#a6b1ad',n:'#5d6976',P:'#fdd0ad',p:'#e28c84',R:'#cc5449',r:'#992f38' };


  function drawItem(ctx, name, x, y, s, arg) {
    const f = ITEM[name];
    if (!f) return [0, 0];
    const rows = f(arg),ink = PP.GIFTS&&Object.hasOwn(PP.GIFTS,name)?GIFTCOL:ITEMCOL;
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < rows[j].length; i++) {
        const ch = rows[j][i];
        if (ch === '.') continue;
        ctx.fillStyle = ink[ch] || '#000';
        ctx.fillRect(Math.round(x + i * s), Math.round(y + j * s), s, s);
      }
    return [rows[0].length, rows.length];
  }
  function itemSize(name, arg) {
    const f = ITEM[name];
    if (!f) return [0, 0];
    const r = f(arg);
    return [r[0].length, r.length];
  }

  // Buf -> canvas
  const _cache = new Map();
  // 用同一张 RGBA 表直接写入 ImageData，保留浏览器的色彩钳制与字节顺序。
  const swatch=new Uint8ClampedArray(4),packed=new Uint32Array(swatch.buffer);
  function ink32(c) {
    const n=parseInt(c.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255;
    if(PP.grade)swatch.set(PP.grade(r,g,b));else {swatch[0]=r;swatch[1]=g;swatch[2]=b;}
    swatch[3]=255;
    if(_cache.size>8192)_cache.clear();
    _cache.set(c,packed[0]);
    return packed[0];
  }
  // 同时显示普通姿势和悬空长尾时，分开复用两张小画布，避免每帧来回改尺寸。
  const staging=[null,null,null,null];
  function blit(ctx, buf, x, y, s, flip) {
    const base=buf,sub=buf.fine?2:1;
    if(buf.fine)buf=buf.fine;
    const slot=(sub===2?2:0)+(buf.inset>4*sub?1:0);
    const _tmp=staging[slot]||(staging[slot]=document.createElement('canvas'));
    if (_tmp.width !== buf.w || _tmp.height !== buf.h) { _tmp.width = buf.w; _tmp.height = buf.h; }
    const tctx = _tmp.getContext('2d');
    let img = _tmp.pixels;
    if (!img || img.width !== buf.w || img.height !== buf.h) {
      img = _tmp.pixels = tctx.createImageData(buf.w, buf.h);
      _tmp.words=new Uint32Array(img.data.buffer,img.data.byteOffset,img.data.byteLength>>>2);
    } else _tmp.words.fill(0);
    const words=_tmp.words;
    let left = buf.w, right = 0, first = buf.d.length, last = -1;
    for (let i = 0; i < buf.d.length; i++) {
      const c = buf.d[i];
      if (c == null) continue;
      if (buf.inset) {
        // 上传这一帧时顺手记下最外侧的实像素，包括耳朵、饰物和长尾。
        const col = i % buf.w;
        if (col < left) left = col;
        if (col > right) right = col;
        if (i < first) first = i;
        last = i;
      }
      words[i]=_cache.get(c)??ink32(c);
    }
    if (buf.inset && last >= 0) {
      base.extent = {
        left:16+(buf.inset-left)/sub,right:(right+1-buf.inset)/sub-16,
        top:31+(buf.ty-Math.floor(first/buf.w))/sub,foot:(Math.floor(last/buf.w)+1-buf.ty)/sub-31
      };
    }
    tctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (buf.res) s /= buf.res;
    y -= (buf.ty || 0) * s; x -= (buf.tx || 0) * s;
    if (flip) {
      ctx.save(); ctx.translate(x + buf.w * s, y); ctx.scale(-1, 1); ctx.drawImage(_tmp, 0, 0, buf.w * s, buf.h * s); ctx.restore();
    } else ctx.drawImage(_tmp, x, y, buf.w * s, buf.h * s);
  }

  // 资料卡给长耳、角和尾巴留同样宽的边。固定整数倍，不跟每一帧的轮廓忽大忽小。
  function blitProfile(ctx,buf) {
    if (!buf.inset) return blit(ctx,buf,0,0,4);
    const {width,height}=ctx.canvas;
    const s=Math.max(1,Math.floor(Math.min(width/buf.w,height/buf.h)));
    blit(ctx,buf,Math.round((width-W*s)/2),Math.round((height-(H-4)*s)/2),s);
  }

  // 自定义花色（照着自家宠物调）：底色 / 花纹 / 肚皮 + 花纹样式
  const _cp = new Map(), pixelCoats = new WeakMap();
  function tone(hex, k) {
    const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function customPal(sp, cu) {
    const key = sp + JSON.stringify(cu);
    if (_cp.has(key)) return _cp.get(key);
    const base = cu.base || '#ee9a4c', dark = cu.stripe || tone(base, -0.3), light = cu.belly || tone(base, 0.75);
    const pal = { base, dark, light, paw: cu.pattern === 'point' ? dark : light, inner: '#f2a3a0', nose: '#e2747c', pattern: cu.pattern || 'tabby', socks: dark, name: '自定义' };
    if (sp === 'dog' && pal.pattern === 'tabby') pal.pattern = 'urajiro';
    if (sp === 'penguin') { pal.inner = '#f0963a'; pal.nose = '#f0963a'; pal.paw = '#f0963a'; }
    const preset = PAL[sp] && Object.values(PAL[sp])[0];
    if (preset) {
      const c = {...preset, ...pal, inner:preset.inner, nose:preset.nose};
      if (preset.spine) { c.spine = dark; c.tip = light; }
      if (preset.wool) { c.wool = light; c.woolShade = tint(light,.18,0); }
      if (preset.mane) { c.mane = dark; c.mane2 = tint(dark,.18,1); }
      if (preset.wing) c.wing = dark;
      if (preset.shell) { c.shell = dark; c.rim = light; c.shell2 = tint(dark,.28,1); }
      if (preset.patch) c.patch = dark;
      if (preset.crest) c.crest = base;
      if (preset.tail) { c.tail = dark; c.tail2 = base; }
      if (preset.nose === preset.paw || preset.tail) c.paw = preset.paw;
      pixelCoats.set(pal, c);
    }
    _cp.set(key, pal);
    return pal;
  }

  var HP = { ell, rect, poly, outline, tint, stitch, K, OUT, RIM, drawEye, lookX, blobFit, FACES: null };
  const STAND_IDLE = new Set(['lion', 'tiger', 'snowleopard', 'polarbear', 'brownbear', 'zebra', 'antelope', 'deer', 'cow', 'yak', 'alpaca', 'sheep', 'hippo', 'pig', 'capybara']);
  const STAND_WALK = new Set([...STAND_IDLE, 'cat', 'dog', 'fox', 'arcticfox', 'fennec']);
  PP.SPR = { HUMAN, STAND_IDLE, STAND_WALK, strideSpan, greets, HP, customPal, tone, _h: { volume, outline, outlineSel, sceneRim, ell, rect, poly, flipV, shift, rot90, mirrorX, buried, drawHat }, W, H, PAD, Buf, PAL, drawPet, blinkEyes, blit, blitProfile, drawIcon, iconSize, drawItem, itemSize, ICONS };
})();
