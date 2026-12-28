// 2D 陪打与鼠标动作的离线时序回归。这里只喂固定测试事件，既不连接桌面事件源也不读取存档。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const out = process.argv[2];
let time = 100, focused = true;
const start = Date.now();
Date.now = () => start + time;
Object.defineProperty(performance,'now',{value:()=>time});
const listeners = {}, desktop = {};
const addEventListener = (e,fn) => (listeners[e]||=[]).push(fn);
const fire = (e,opts) => listeners[e].forEach(fn=>fn(opts));
global.window = {addEventListener,petAPI:{
  onKey:fn=>desktop.tap=fn, onCapsOff:fn=>desktop.capsOff=fn, onWheel:fn=>desktop.wheel=fn, onCursor:fn=>desktop.cursor=fn, onIdle:fn=>desktop.idle=fn,
  setInteractive() {},
}};
global.document = {addEventListener,body:{style:{}},querySelectorAll:()=>[],hasFocus:()=>focused};
for (const f of ['core','sprites','data','beasts','world','pet','actions','features','interact']) require('../renderer/js/'+f+'.js');
const PP=window.PP, {G,F}=PP;
PP.keycap=require('../renderer/js/keycap');
const p=PP.Pet.create('cat','orange','测试伙伴',{shiny:false});
const q=PP.Pet.create('dog','white','测试伙伴 2',{shiny:false});
const s={mainId:p.d.id,mode:'mini',autoQuiet:false,size:2};
Object.assign(PP,{scene:{hot:()=>null},events:{found(){}},save:{soon(){}},mainPet:()=>G.pets.find(a=>a.d.id===s.mainId)});
Object.assign(G,{save:{settings:s},pets:[p],all:[p,q],W:1000,H:640,ground:634});
Object.assign(p,{x:500,y:G.ground,facing:1});
PP.bindInput();
const local = (key,opts={}) => fire('keydown',{isTrusted:true,key,code:'Key'+key.toUpperCase(),...opts});
const reset = (mode='mini') => {
  for (const a of G.pets) a.interrupt(true);
  Object.assign(G,{bar:null,hoverPet:null,pets:[p]});
  Object.assign(s,{mode,mainId:p.d.id,size:2});
  Object.assign(p,{x:500,y:G.ground,facing:1,leftBeat:false,lastBeat:null,eyeS:null});
  Object.assign(G.mouse,{onScreen:false});
  F.clearCap();F.keys.length=0; time+=250;
};
const report={};
function key() {
  const fills=[];
  let x=0,y=0;
  F.render({
    globalAlpha:1, save(){},restore(){},
    translate(a,b){x=a;y=b;},
    fillRect(a,b,w,h){fills.push([a,b,w,h,this.fillStyle,this.globalAlpha]);}
  });
  if (!fills.length) return null;
  const w=fills[1][2],h=fills[0][3],alpha=fills[0][5];
  const cells=fills.slice(2).filter(z=>z[4]===fills[0][4]);
  const k=cells[0]?.[2];
  assert.ok(cells.length>5 && Number.isInteger(k));
  const rows=Array(7).fill(0),pad=k===1?1:0;
  for (const [i,j,a,b] of cells) {
    assert.equal(a,b); assert.equal(a,k);
    const u=(i-pad)/k-3,v=(j-pad)/k-2;
    assert.ok(u>=0&&u<5&&v>=0&&v<7);
    rows[v] |= 16>>u;
  }
  return {x,y,w,h,alpha,rows,color:fills[2][4],k};
}
const A=[14,17,17,31,17,17,17], Z=[31,1,2,4,8,16,31], paw=[10,10,17,4,14,31,27];
for (const mode of ['mini','band']) for (const order of ['local','desktop']) {
  reset(mode);
  if (order==='local') { local('a'); time+=10; desktop.tap(); }
  else { desktop.tap(); time+=10; local('a'); }
  assert.deepEqual(key()?.rows,A);
  assert.equal(F.keys.length,1);
  assert.equal(p.keyPhase,1);
  time+=135;
  local('z');
  assert.deepEqual(key().rows,Z);
  assert.equal(p.keyPhase,3);
  assert.equal(F.keys.length,2);
  report.delivery=(report.delivery||0)+1;
}
reset();
const forms=new Set();
for(let i=0;i<26;i++) {
  time+=220;local(String.fromCharCode(97+i));
  forms.add(key().rows.join(','));
}
assert.equal(forms.size,26);
assert.ok(F.keys.every(Number.isFinite));
report.distinct=forms.size;
// 只看物理键。Shift 不改变键面，数字和小键盘可以显示。系统通道只喂模拟图案编号。
const seven=[31,1,2,4,8,8,8];
for(const [character,opts,expect] of [
  ['A',{shiftKey:true},A],['q',{code:'KeyA'},A],['7',{code:'Digit7'},seven],['7',{code:'Numpad7'},seven]
]) {
  reset();local(character,opts);assert.deepEqual(key()?.rows,expect);
  report.physical=(report.physical||0)+1;
}
for(const arg of [{altKey:true},{ctrlKey:true},{metaKey:true},{isComposing:true},{isTrusted:false},
    {code:'Unidentified'},{key:'中',code:''},{unfocused:true}]) {
  reset(); focused=!arg.unfocused;
  local('a',arg);
  assert.deepEqual(key()?.rows,paw);
  focused=true;
  report.private=(report.private||0)+1;
}
for(const target of [{isContentEditable:true},...['input','textarea','select','[role="textbox"]'].map(tag=>({
  type:tag==='input'?'password':'text',closest:selectors=>selectors.split(',').includes(tag)
}))]) {
  reset();local('a',{target});
  desktop.tap(1);
  assert.equal(key(),null);
  assert.equal(F.keys.length,0);
  report.form=(report.form||0)+1;
}
const artwork=PP.keycap.artwork({KeyA:40,KeyZ:56});
for(const [id,expect] of [
  [artwork({keycode:40},true),A],[artwork({keycode:56},true),Z],[artwork({keycode:40},false),paw],
  [artwork({keycode:40,ctrlKey:true},true),paw],[artwork({keycode:83},true),paw],['a',paw],[-1,paw]
]) {
  reset();focused=false;desktop.tap(id);
  assert.deepEqual(key()?.rows,expect);
  desktop.capsOff();assert.equal(key(),null);
  report.background=(report.background||0)+1;
}
reset();document.hidden=true;desktop.tap(1);assert.equal(key(),null);
document.hidden=false;focused=true;
for(const ev of ['blur','focusin','visibilitychange','swap','mode','bar','held','interrupted','hidden']) {
  reset(); local('a'); assert.ok(key());
  if (ev==='swap') { G.pets.push(q); s.mainId=q.d.id; }
  else if (ev==='mode') s.mode='band';
  else if (ev==='bar') G.bar={h:40,free:[[200,720]]};
  else if (ev==='held') p.held=true;
  else if (ev==='interrupted') p.interrupt();
  else if (ev==='hidden') p.inDoor=true;
  else fire(ev);
  assert.equal(key(),null);
  p.held=p.inDoor=false;
  report.cleared=(report.cleared||0)+1;
}
for(const state of [{held:true},{sleeping:true},{peek:true},{petting:.3},{target:250},{airborne:true},{inDoor:true},{inDen:true},
    {isleHide:true},{transit:true},{outing:true},{wade:10},{carry:{}},...['fishDesk','eat','petted','emerge','groom','landing','rollPaper'].map(action=>({action}))]) {
  reset();
  const old=Object.fromEntries(Object.keys(state).map(k=>[k,p[k]]));
  Object.assign(p,state);
  local('z'); desktop.tap(); time+=150; local('z');
  assert.equal(key(),null);
  assert.notEqual(p.anim,'type');
  Object.assign(p,old);
  report.protected=(report.protected||0)+1;
}
const speeds = [40,100,130,160,190,220,500];
report.bursts=speeds.map(interval=>{
  reset();
  const n=16;
  const sides=[],shapes=[];
  for(let i=0;i<n;i++) {
    time+=interval;
    local(i%2?'z':'a');
    const cap=key();
    assert.deepEqual(cap.rows,i%2?Z:A);
    sides.push(Math.sign(cap.x-p.x));shapes.push(p.keyPhase);
  }
  if(interval<180) assert.equal(new Set(sides).size,1);
  if(interval>=96) for(let i=0;i<n;i++) assert.equal(shapes[i],i%2?3:1);
  return {interval,positions:new Set(sides).size,down:shapes.length};
});
report.samples=0;
for(const mode of ['mini','band','bar']) for(let size=1;size<=4;size+=.25) {
  for (const where of ['left','center','right','neighbor','pair']) for(const side of [-1,1]) {
    reset(mode==='bar'?'mini':mode);
    if(mode==='bar') G.bar={h:48,free:[[20,400]]};
    s.size=size;
    const [lo,hi]=G.bar?.free[0] || [0,G.W], S=G.S;
    p.x=where==='left'?lo+16*S:where==='right'?hi-16*S:(lo+hi)/2;
    if (where==='neighbor'||where==='pair') {
      G.pets.push(q); q.x=p.x+34*S*side; q.y=p.y;
      if (where==='pair') G.pets.push({...q,x:p.x-34*S*side,interrupt(){}});
    }
    p.leftBeat=side>0;
    local('a');
    const born=time;
    for (const age of [0,34,80,90,120,200,320,400,464]) {
      time=born+age;
      const cap=key();
      if(mode==='bar'&&where==='pair') { assert.equal(cap,null);continue; }
      assert.ok(cap,JSON.stringify({mode,size,where,side,age}));
      const {x,y,w,h,alpha,rows}=cap;
      assert.ok(x>=lo&&x+w<=hi&&y>=(G.bar?G.H-G.bar.h:0)&&y+h<=G.H);
      assert.ok(G.pets.every(r=>x+w<=r.x-16*S||x>=r.x+16*S||y+h<=r.y-38*S));
      assert.ok(alpha>0 && alpha<=1);
      if(age<=320) assert.equal(alpha,1);
      if(age>=400) assert.ok(alpha<1);
      assert.deepEqual(rows,A);
      assert.equal(p.keyPhase,age<86?(side<0?1:3):(side<0?0:2));
      report.samples++;
    }
    time=born+480;
    assert.equal(key(),null);
  }
}
reset();
G.hoverPet=p;
local('a');
const ticks=count=>{for(let i=0;i<count;i++){time+=1000/30; PP.interactTick(1/30); p.update(1/30);}};
ticks(18); assert.equal(p.anim,'type'); ticks(15); assert.equal(p.anim,'idle'); assert.equal(p.action,null);
p.petting=.7;
p.run('petted',PP.ACTIONS.petted);
ticks(6);assert.equal(p.eyes,'happy');
ticks(21);assert.equal(p.eyes,'open');
ticks(30);assert.equal(p.action,null);
p.blinkT=0;
const blink=[];
for (let i=0;i<5;i++) {ticks(1);blink.push(PP.SPR.blinkEyes(p.eyes,p.blinking));}
assert.deepEqual(blink,['blink','closed','closed','blink','open']);
report.blink=blink;
reset();
G.hoverPet=p;
const point=(dx,dy=0)=>Object.assign(G.mouse,{onScreen:true,x:p.headPos[0]+dx,y:p.headPos[1]+dy,lastMove:Date.now()});
point(-1500);ticks(4);assert.ok(p.look[0]<-.4);assert.equal(p.facing,1);
point(8);ticks(8);assert.equal(p.facing,1);
point(-1300);ticks(6);assert.equal(p.facing,-1);
point(0,-700);ticks(14);assert.ok(p.look[1]<-.9);
for (let i=0;i<32;i++) {point(i%2?8:-8);ticks(1);assert.equal(p.facing,-1);}
report.follow=true;
p.interrupt(true);
// 独立测量名字、带图钉的便签、番茄钟和三行气泡。侧边放不下时可暂收低优先级牌子。
const layout={frames:0,shown:0,hidden:0,wideHidden:0};
const third=PP.Pet.create('arctichare','white','测试伙伴 3',{shiny:false});
for (const [W,H] of [[360,206],[412,338],[620,424],[1280,760]]) {
  for (const size of [1,1.5,2,3,4]) for(const bar of [0,48]) for (const side of [-1,0,1]) {
    reset();
    G.W=W;G.H=H;G.bar=bar?{h:bar,free:[[6,W-6]]}:null;
    s.size=size;
    const S=G.S, y=H-4, step=36*S;
    const x=side<0?18*S+2:side>0?W-18*S-2:W/2;
    const bounds=[];
    G.pets=[p,q,third].filter((pet,j)=>{
      const offset=side===0?[0,-1,1][j]:-side*j;
      pet.x=x+step*offset; pet.y=y;
      if (pet.x<16*S||pet.x>W-16*S) return false;
      pet._stamp={extent:{left:17,right:18,top:33,foot:1}};
      bounds.push([pet.x-17*S,y-33*S,pet.x+18*S,y+S]);
      return true;
    });
    assert.equal(key(),null);
    const place=(pet,w,h,feet=false,pin=0)=>{
      const result=F.labelPosition(pet,pet.x,w,h,feet,pin);
      if(!result) {layout.hidden++;if(W>=620)layout.wideHidden++;return;}
      const [x,y]=result,l=x-w/2,r=x+w/2+2,t=y-pin,b=y+h;
      assert.ok(l>=0&&r<=W&&t>=0&&b<=H-bar);
      assert.ok(bounds.every(([a,c,d,e])=>r<=a||l>=d||b<=c||t>=e),JSON.stringify({W,H,x,y,w,h,pin,bar,bounds}));
      bounds.push([l,t,r,b]); layout.shown++;
    };
    place(p,78,28);
    for (const pet of G.pets) place(pet,180,22,false,3);
    for (const pet of G.pets) {place(pet,218,70);place(pet,108,22,true);}
    layout.frames++;
  }
}
assert.ok(layout.shown>500 && layout.wideHidden===0,JSON.stringify(layout));
report.layout=layout;
if (out) {fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'motion.json'),JSON.stringify(report,null,2));}
console.log(JSON.stringify(report,null,2));
