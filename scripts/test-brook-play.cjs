// 真实键盘、鼠标、寻路、消费和游钓。快进的是鱼靠岸之前的等待时间。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const folder=path.resolve(process.argv[2]||'../Desktopia-evidence/creek');
fs.mkdirSync(folder,{recursive:true});
const play=async page=>{
 const info=await page.evaluate(async ()=>{
   const I=PP.isle,D=I.fpDebug,P=PP.G,S=P.save.settings,B=PP.BROOK,E=PP.econ;
   if(!PP.g3.init())throw Error('WebGL2');
   const env=PP.env.get();PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
   Object.assign(S,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpFov:78,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
   await PP.HORIZON.prepare('brook').ready;
   PP.G.save.flags.journalWelcome=1;
   if(!PP.JOURNEY.enter(true))throw Error('无法展开主角所在世界');
   I.travel('brook');
   const f=I.fpState(),canvas=document.createElement('canvas'),gl=PP.g3.canvas().getContext('webgl2');
   canvas.width=P.W;canvas.height=P.H;
   const c=canvas.getContext('2d'),legs=[];
   function render(){
     f.last=performance.now();f._camT=null;f._cam=null;f.mx=null;f.my=null;
     c.clearRect(0,0,canvas.width,canvas.height);
     I.renderBack(c);I.renderFront(c);
     if(f._herr||gl.isContextLost()||gl.getError())throw Error(f._herr||'渲染错误');
   }
   function viaMap(address){
     D.mapToggle();if(!D.mapState())throw Error('地图打不开');
     D.mapRender(c,canvas.width,canvas.height);
     const link=D.mapState().links.find(k=>k.p.address?.id===address.id);
     if(!link)throw Error('缺少地图站点 '+address.id);
     D.mapClick(link.x+26,link.y+11);
   }
   function arrive(address){
     if(f.mapGoal?.address?.id!==address.id)throw Error('目的地错误 '+f.mapGoal?.address?.id);
     let steps=0;const trace=[];
     while(steps<2600&&(f.auto||f.mapGoal)){
       steps++;D.tick(1/30);
       const blocked=D.bodyHits(f.q.u,f.q.v,f.q.z+.11,7.68);
       trace.push([f.q.u,f.q.v,f.q.z]);if(trace.length>8)trace.shift();
       if(blocked||f.swim||f.air)throw Error('到 '+address.id+' 路上遇阻 @'+JSON.stringify({trace,blocked,swim:f.swim,air:f.air,next:f.auto?.pts?.slice(0,4)}));
     }
     const [x,y]=address.stand||[address.u,address.v];
     const err=Math.hypot(x-f.q.u,y-f.q.v);
     if(err>.66||steps===2600)throw Error(address.id+' 终点偏差 '+err);
     for(let i=0;i<3;i++)render();
     const hot=D.hot(),cast=D.castAt(null,null,false);
     if(address.pk&&hot?.pk!==7300)throw Error('鱼饵箱准星 '+JSON.stringify(hot));
     if(!address.pk&&!cast)throw Error('钓位无水 '+address.id);
     legs.push({id:address.id,steps,err,pk:hot?.pk,water:cast?.kind});
   }
   function go(s){viaMap(s);arrive(s);}
   function inventory(){
     const e=E.E(),bait={};
     for(const id of ['worm','cricket','dough','lure'])bait[id]=e.bag['bait_'+id]||0;
     return {bait,money:e.fish,uses:e.lureUses||8};
   }
   function picture(){return canvas.toDataURL('image/jpeg',.93).split(',')[1];}
   render();render();go(B.box);
   const clicks=window.brookInputs;
   window.bankTest={I,D,B,E,f,legs,go,arrive,render,picture,inventory,clicks};
   return inventory();
 });
 const key=async k=>page.keyboard.press(k),pic=async name=>{
   const b64=await page.evaluate(()=>bankTest.picture());
   fs.writeFileSync(path.join(folder,name+'.jpg'),Buffer.from(b64,'base64'));
 };
 const box='.creek-box',balance=async()=>page.evaluate(()=>bankTest.inventory());
 const checkBox=async()=>assert.equal(await page.locator(box).count(),1);
 const card=async name=>{
   // 将场景画面铺回游戏画布，保留实际浮层。
   await page.evaluate(()=>{
     PP.debug?.render();
   });
   await page.screenshot({path:path.join(folder,name+'.png')});
 };
 const take=async selector=>page.locator(selector).click({force:true,timeout:5000});
 await pic('counter');await key('e');await checkBox();assert.deepEqual(await balance(),info);
 await card('cabinet');
 await key('Escape');assert.equal(await page.locator(box).count(),0);
 await page.evaluate(()=>{const {I,render}=bankTest;if(I.dest()!=='brook'||!I.fpState())throw Error('Esc 离开钓场');render();});
 await key('e');await checkBox();assert.deepEqual(await balance(),info);
 const prices=await page.evaluate(()=>['worm','cricket','dough','lure'].map(k=>PP.econ.baitQuote('bait_'+k)));
 let paid=0;
 for(const [i,name]of ['worm','cricket','dough','lure'].entries()){
   if(!i){
     await page.keyboard.down('1');await page.keyboard.down('1');await page.keyboard.up('1');
   }else await take(box+' [data-stock="'+name+'"]');
   paid+=prices[i];
   const state=await balance();
   if(state.money!==info.money-paid)console.error('饵箱未按标价扣费',name,state,info.money-paid,await page.evaluate(()=>({clicks:bankTest.clicks,visible:document.querySelector('.creek-box')?.innerText,active:document.activeElement?.tagName,focus:document.querySelector('.creek-box .kfocus')?.outerHTML?.slice(0,230)})));
   assert.equal(state.money,info.money-paid);
   assert.equal(state.bait[name],info.bait[name]+1);
   const paidNote=await page.locator(box+' .tide-note').innerText();
   assert(paidNote.includes('已放进背包')&&paidNote.includes('花了 '+prices[i]+' 个小鱼干'),name+' 购买回执与金额 '+paidNote);
 }
 await card('packed');
 // 独立存档模拟同时从别处多收一个小鱼干，随后恢复。刷新不得换键号、焦点或重复买饵。
 if(process.env.BROOK_PRICES){
   const original=await balance();
   for(const change of [1,-1]){
     const cash=await page.evaluate(change=>{
       const offer=document.querySelector('.creek-box [data-stock="cricket"]');offer.focus();
       return bankTest.E.E().fish+=change;
     },change);
     await page.waitForFunction(n=>+document.querySelector('.creek-box .creek-offer strong').textContent===n,cash,{polling:100,timeout:3200});
     const controls=await page.evaluate(()=>({
       numbers:[...document.querySelectorAll('.creek-box .sp .kn')].map(b=>Number(b.textContent)),
       focus:document.activeElement?.dataset.stock
     }));
     assert.deepEqual(controls,{numbers:[1,2,3,4,5,6,7],focus:'cricket'});
     assert.deepEqual((await balance()).bait,original.bait);
   }
   assert.deepEqual(await balance(),original);
   await card('refreshed');
 }
 await take(box+' [data-spot=pier]');
 await page.evaluate(()=>bankTest.arrive(bankTest.B.spots[0]));
 const fish=[];
 for(const [i,bait]of ['worm','lure','cricket'].entries()){
   if(i)await page.evaluate(i=>bankTest.go(bankTest.B.spots[i]),i);
   await pic('base'+i);
   await key('l');
   if(!i){
      await card('baits');await key('Escape');const clean=await page.evaluate(()=>!bankTest.f.fish&&!bankTest.f.p.tool&&bankTest.I.dest()==='brook');
      assert.equal(clean,true);await key('l');
   }
   await take('.baitpick [data-b="'+bait+'"]');
   const got=await page.evaluate(i=>{
     const {f,E,render}=bankTest;
     if(!f.fish||f.p.tool?.k!=='rod')throw Error('未抛竿');
     const line=f.fish;
     if(line.scene!=='brook'||line.kind!=='river')throw Error('错误水域');
     line.t0=performance.now()-900;render();line.come=performance.now()-30;render();line.arrive=performance.now()-30;render();
     for(let j=0;j<6&&line.ph==='nibble';j++){line.probe=performance.now()-20;render();}
     if(line.ph!=='bite')throw Error('鱼未咬钩');
     line.biteEnd=performance.now()+5000;
     return {species:line.sp.id,name:line.sp.name,old:E.E().dex?.[line.sp.id]?.n||0,kind:line.kind};
   },i);
   await pic('bite'+i);await key('e');
   const outcome=await page.evaluate(g=>{
     const {f,render,E}=bankTest;if(f.fish||f.p.tool?.k==='rod')throw Error('鱼线未收');render();
     return E.E().dex?.[g.species]?.n||0;
   },got);
   assert.equal(outcome,got.old+1);
   fish.push(got);await pic('fish'+i);
   // 先保留收竿当帧，另拍鱼获签展开后的文字和实物，不改变按键或结算。
   await page.waitForTimeout(314);
   await page.evaluate(()=>bankTest.render());await pic('leaf'+i);
 }
 const end=await balance();
 assert.equal(end.bait.lure,info.bait.lure+1);
 assert.equal(end.uses,7);
 assert.equal(end.bait.worm,info.bait.worm);
 assert.equal(end.bait.cricket,info.bait.cricket);
 await key('l');await take('.baitpick [data-b=dough]');
 const summary=await page.evaluate(()=>{
   const {I,D,f,render,inventory,legs}=bankTest,cast=f.fish;
   if(!cast||cast.bait!=='dough')throw Error('未用面团作饵 '+JSON.stringify({clicks:bankTest.clicks,inventory:inventory(),selected:PP.G.save.settings.bait,open:PP.hud.isOpen()}));
   I.travel(null);render();
   if(I.dest()||!cast.closed||f.fish||f.p.tool?.k==='rod')throw Error('过门残留鱼竿');
   PP.save.write();
   return {legs,after:inventory(),ledger:PP.journal.read().rows.filter(r=>r.kind==='fish').length};
 });
 assert.deepEqual(summary.after,end);assert.equal(summary.ledger,3);
 const clicks=await page.evaluate(()=>bankTest.clicks);
  const activations=clicks.filter(([type])=>type==='click');
  assert(activations.length>=9&&activations.every(([,key,n,shown])=>shown&&n>=.3),'选饵或买饵动作开始时尚不可见 '+JSON.stringify(clicks));
  const report={info,prices,paid,fish,clicks,...summary};
 fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));
 return report;
};
runPlaytest(play,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:990,height:654},async setup(p){
  p.setDefaultTimeout(120000);
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;
    // 在桌面点击穿透判定的捕获监听器之前观测。刚开箱的数字键 1 和第一帧选饵也应当可用。
    const clicks=window.brookInputs=[];
    for(const kind of ['pointerdown','click','keydown'])window.addEventListener(kind,e=>{
      const b=e.target.closest('.sp'),pop=document.querySelector('.tidepick');
      if(!pop)return;
      const opacity=+getComputedStyle(pop).opacity;
      clicks.push([kind,e.key||b?.dataset?.stock||b?.dataset?.b,opacity,PP.seen(b||pop),e.detail,e.repeat]);
      if(clicks.length>32)clicks.shift();
    },true);
    let seed=26991;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
