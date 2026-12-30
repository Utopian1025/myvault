// node scripts/test-turn-drag.cjs OUT
// 直接载入窗口的鼠标处理器与门口法线，模拟拖动与锁定模式的增量。不请求系统鼠标锁。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2];
assert(out,'需要输出目录');
const read=n=>fs.readFileSync(path.resolve(__dirname,'../renderer/js',n+'.js'),'utf8').replaceAll('\r','');
const s=read('island'),city=read('fort_city');
const start=s.indexOf('const turnBy ='),end=s.indexOf('function fpStepTo(',start);
assert(start>0&&end>start);
const line=(source,a,b='')=>{const lines=source.split('\n').filter(x=>x.includes(a)&&x.includes(b));assert.equal(lines.length,1,a);return lines[0].trim();};
const blur=line(s,"addEventListener('blur'","cancelTurn"),blocked=line(s,'const draggingUI=');
const portal=line(s,'fp.yaw += Math.atan2(-to.ny'),arrow=line(read('depthWalk'),'if(turn)p.yaw+=');
const a=Function('const D=Math.PI/180;return '+city.match(/const EAST_LANE=([^;]+);/)[1])();
const home={nx:Math.cos(a),ny:Math.sin(a)},outer={nx:0,ny:1};
const close=(v,expected)=>assert(Math.abs(v-expected)<1e-10,JSON.stringify({v,expected}));
const rows=[],locked=[];
for(const mode of ['out','home','arrow'])for(const fpDrag of ['look','grab'])for(const fpInvX of [false,true])for(const fpInvY of [false,true]){
  const from=mode==='home'?outer:home,to=mode==='home'?home:outer,events={},used=[];
  const fp={keys:new Set(['f','run']),yaw:Math.atan2(from.ny,from.nx),pitch:0};
  if(mode==='arrow')fp.depth={};
  const nil=()=>{},no=()=>false;
  const c={fp,crossing:{frame:from},to,G:{},PP:{refreshInteractive:nil},Math,fpSens:()=>1,S:()=>({fpDrag,fpInvX,fpInvY}),
    fpUse:(xy,side)=>used.push([xy,side]),vale:{click:no},U:{clamp:(v,a,b)=>Math.max(a,Math.min(b,v))},
    document:{body:{style:{}}},sphere:no,travelling:no,flightDeck:null,bigMap:null,fpMenu:false,guided:no,lookPref:no,lookOn:no,miniHit:no,dropOrbit:nil,
    addEventListener:(type,f)=>(events[type]||=new Set()).add(f),removeEventListener:(type,f)=>events[type].delete(f)};
  c.window=c;vm.createContext(c);vm.runInContext([s.slice(start,end),blocked,blur].join('\n'),c);
  const emit=(name,x,y)=>{for(const f of events[name]||[])f({clientX:x,clientY:y});};
  const ui=()=>vm.runInContext('draggingUI()',c);
  const released=()=>{assert(!c.G.uiDrag&&!fp.cancelTurn);assert.equal(events.mousemove.size,1);assert.equal(events.mouseup.size,1);};
  const origin=fp.yaw,xStep=.006*(fpInvX?-1:1)*(fpDrag==='grab'?-1:1),yStep=-.006*(fpInvY?-1:1)*(fpDrag==='grab'?-1:1);
  // 手抖六像素仍能点按，普通界面拖动依然暂停。
  c.G.uiDrag=true;assert.equal(ui(),true);c.G.uiDrag=false;
  c.fpDown(140,100);emit('mousemove',146,100);close(fp.yaw,origin);
  emit('mouseup',146,100);released();assert.equal(used.length,1);assert.equal(used[0][1],1);
  // 穿过石门或按转向键时仍握住鼠标，下一次一像素微调必须叠加到新方向。
  c.fpDown(140,100);emit('mousemove',146,100);close(fp.yaw,origin);
  emit('mousemove',151,100);close(fp.yaw,origin+11*xStep);
  assert(c.G.uiDrag&&fp.cancelTurn&&!ui());assert(fp.keys.has('f')&&fp.keys.has('run'));
  if(mode==='arrow'){
    c.p=fp;c.turn=1;c.dt=.45;vm.runInContext(arrow,c);
  }else vm.runInContext(portal,c);
  const crossed=fp.yaw;
  assert(Math.abs(crossed-origin-11*xStep)>.5);
  fp.pitch=.21;emit('mousemove',152,101);const dx=fp.yaw-crossed,dy=fp.pitch-.21;
  close(dx,xStep);close(dy,yStep);
  emit('mouseup',152,101);released();assert.equal(used.length,1);
  // 失焦后旧窗口的余下移动与松键都不能转身或触发互动。
  c.fpDown(152,101);const final=fp.yaw;
  emit('blur');released();emit('mousemove',180,105);emit('mouseup',180,105);
  close(fp.yaw,final);assert.equal(used.length,1);
  rows.push({mode,fpDrag,fpInvX,fpInvY,origin,crossed,dx,dy});
  // 已锁定视角时客户端位置不再变化，读浏览器上报的移动增量。减小和放大灵敏度，
  // 检查翻转方向、限制异常位移、放开鼠标和球形模式不接管，以及始终保留跑步。
  const relative=(movementX,movementY)=>{
    for(const f of events.mousemove)f({clientX:140,clientY:100,movementX,movementY});
  };
  c.noticeView=nil;c.lookOn=()=>true;
  for(const sens of [.3,1,2,3]){
    c.fpSens=()=>sens;fp.pitch=0;
    const initial=fp.yaw,k=sens*.0024,sx=fpInvX?-1:1,sy=fpInvY?-1:1;
    relative(36,-11);
    close(fp.yaw,initial+36*sx*k);close(fp.pitch,11*sy*k);
    relative(-36,11);
    close(fp.yaw,initial);close(fp.pitch,0);
    relative(600,0);
    close(fp.yaw,initial+150*sx*k);
    relative(-600,0);
    close(fp.yaw,initial);
    for(const gate of ['travelling','sphere','lookOn']){
      const original=c[gate];c[gate]=()=>gate!=='lookOn';
      relative(82,66);c[gate]=original;
      close(fp.yaw,initial);close(fp.pitch,0);
    }
    assert(fp.keys.has('f')&&fp.keys.has('run')&&!ui());
    locked.push({mode,fpDrag,fpInvX,fpInvY,sens});
  }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'turn-drag.json'),JSON.stringify(rows,null,2));
fs.writeFileSync(path.join(out,'turn-relative.json'),JSON.stringify(locked,null,2));
console.log(JSON.stringify({turns:rows.length,relative:locked.length,maxPixelDegrees:Math.max(...rows.map(a=>Math.abs(a.dx)))*180/Math.PI}));
