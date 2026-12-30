// node scripts/test-guide-reversal.cjs。仅替代绘制和外壳节点，逐帧执行正式指南、键盘处理和视窗控制器。
// 真实纸页排版、鼠标、地图和版本重入请另跑 test-version-guide.cjs --world --crystal。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
function el(){
 const cls=new Set();
 return {style:{setProperty(){},removeProperty(){}},dataset:{},classList:{add:k=>cls.add(k),remove:k=>cls.delete(k),contains:k=>cls.has(k),toggle(k,on){if(on)cls.add(k);else cls.delete(k);}},isConnected:true,
  before(el){this.prior=el;},setAttribute(){},addEventListener(){},focus(){},remove(){this.isConnected=false;},blur(){},closest(){return null;},
  getBoundingClientRect(){return {left:26,top:165,right:236,bottom:203};},
  appendChild(a){a.isConnected=true;return a;},querySelector(){return el();},querySelectorAll(){return [];}};
}
const body=el(),root=el(),view=el(),map=el(),out=el(),bar=el(),layout={},events={},pet={name:'芝麻',d:{id:'cat',species:'cat'}};
let current,panel,guide,clock=0;
bar.querySelector=s=>s.includes('=view')?view:s.includes('=map')?map:s.includes('=out')?out:null;
const document={activeElement:body,body,createElement(name){const n=el();if(name==='aside')guide=n;return n;},getElementById:()=>root,querySelector:s=>s==='#ui'?root:s==='.fpbar'?bar:null,querySelectorAll:()=>[]};
const S={planetView:true,journeyOpen:true,fpDist:7,fpBox:{size:240,cx:.7,cy:.45},planetBox:{size:156,cx:.3,cy:.55}};
const P={G:{isle:true,W:835,H:616,save:{settings:S,flags:{journalWelcome:1}}},mainPet:()=>pet,littleArt:()=>'<svg></svg>',refreshInteractive(){},save:{write(){},soon(){}},PET_FOLIO:{portrait(){},habitat:()=>({water:false})},SETTINGS_FOLIO:{attach:()=>({})},firstWalk:{active:()=>false},onboard:{hide(){}},syncPets(){},setView(v){this.G.isle=v==='isle';},ui:{panel(_,leaf){current=leaf;panel=el();return panel;},modalOpen:()=>!!panel?.isConnected,closePanel(){panel?.remove();},closeAll(){this.closePanel();}}};
const window={PP:P,addEventListener(t,fn){(events[t]||=[]).push(fn);},matchMedia:()=>({matches:false})};
const env={window,document,MutationObserver:class{observe(){} disconnect(){}},performance:{now:()=>clock},setTimeout(){},clearTimeout(){}};
for(const f of ['worldWindow','journey','guide'])vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js',f+'.js'),'utf8'),env,{filename:f});
const W=P.WORLD_WINDOW;
P.isle={fpOn:()=>P.G.isle,fpState:()=>({p:pet}),crystalView(on){W.begin(on);S.planetView=on;},rect:()=>({vx0:2,vy0:2,vw:240,vh:240})};
const key=code=>{for(const fn of events.keydown||[])fn({code,target:body,stopImmediatePropagation(){},preventDefault(){}});};
const frame=()=>{clock+=22;W.step(clock,layout);if(!W.transition()&&!W.spherical()&&P.GUIDE.inField())P.GUIDE.tick();};
const settle=()=>{for(let n=0;n<112&&W.transition();n++)frame();assert(!W.transition());};
const start=()=>{
 P.G.isle=true;S.planetView=true;S.journeyOpen=true;W.layout(layout,P.G.W,P.G.H);
 P.GUIDE.open();
 const page=()=>current.onclick({target:{closest:()=>({dataset:{guide:'next'}})}});
 for(let i=0;i<3;i++)page();assert.match(current.innerHTML,/展开试试/);page();
 assert(P.GUIDE.inField());assert(!W.spherical());assert(guide.isConnected);
};
const release=()=>{assert(!guide.isConnected);assert(!P.GUIDE.active());assert.equal(P.GUIDE.region(),null);assert(![view,map,out].some(e=>e.classList.contains('dg-target')));};
let count=0;
for(const code of ['Enter','NumpadEnter','Escape','KeyQ'])for(const n of [0,1,4,12,25,31]){
 start();for(let i=0;i<n;i++)frame();
 assert(guide.hidden&&W.transition());assert.equal(P.GUIDE.region(),null);key(code);release();settle();
 if(code==='KeyQ')assert(!P.G.isle);else assert(W.spherical());
 count++;
}
for(const reduced of [false,true]){
 S.reduceMotion=reduced;
 for(const via of ['planet','fold']){
  start();settle();assert(!guide.hidden&&view.classList.contains('dg-target'));
  const occupied=P.GUIDE.region();assert.equal(occupied.top,165);frame();assert.equal(P.GUIDE.region(),occupied);
  S.fpDist=S.fpDist===7?0:7;frame();assert(map.classList.contains('dg-target'));
  assert.notEqual(P.GUIDE.region(),occupied);
  map.classList.add('on');frame();assert(guide.innerHTML.includes('收起地图'));
  map.classList.remove('on');frame();assert(out.classList.contains('dg-target'));
  P.JOURNEY[via]();release();settle();count++;
 }
}
// 从桌面首次展开，工具条在地形就绪前不会出现。按慢机的真实次序逐次处理帧。
const queue=[];env.requestAnimationFrame=fn=>queue.push(fn);
const flush=()=>queue.splice(0).forEach(fn=>fn(clock));
Object.assign(pet,{x:125,y:260,bodyH:()=>44});
Object.assign(P,{curView:()=>'top',U:{clamp:(a,b,c)=>Math.min(c,Math.max(a,b))}});
// 邀请的 eligible() 条件依赖指南仍在活动。
P.onboard.invite=()=>assert(P.GUIDE.active());
for(const end of ['ready','escape','fold','replace']){
 P.JOURNEY.fold();let loaded=false,ended=0;
 P.isle.arrivalPrep=()=>({step:()=>loaded,stop:()=>ended++});
 P.GUIDE.open();
 assert(!P.G.isle);for(let i=0;i<4;i++)current.onclick({target:{closest:()=>({dataset:{guide:'next'}})}});
 const origin=clock;
 for(const t of [40,640,11999,12001,15500,24300,31000,33000,45000]){
  clock=origin+t-22;flush();frame();assert(P.JOURNEY.busy());
  assert(P.GUIDE.inField()&&guide.hidden&&guide.isConnected,'慢启动等待实操 '+t+'ms');
 }
 if(end==='ready'){
  loaded=true;flush();frame();assert(P.G.isle&&P.GUIDE.inField());
  assert(!guide.hidden&&view.classList.contains('dg-target'));P.JOURNEY.fold();
 }else if(end==='escape')assert(P.JOURNEY.dismiss());
 else if(end==='fold')P.JOURNEY.fold();
 else{P.JOURNEY.planet();assert(!P.GUIDE.inField());assert(P.JOURNEY.dismiss());}
 release();loaded=true;flush();frame();assert(!queue.length&&!P.G.isle&&!P.JOURNEY.busy());
 assert.equal(ended,end==='replace'?2:1);count++;
}
console.log(JSON.stringify({cases:count,trialVisible:!!P.GUIDE.inField(),result:'passed'}));
