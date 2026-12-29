// node scripts/test-angling-springs.cjs [证据目录]
// 地形由实装 2D 软件光栅生成。通过实际水面热区、选饵按钮、等待、收竿、卡片与图鉴验算。
// 仅以简化载体模拟 DOM、伙伴走到指定地点和时钟。无浏览器，不读本地玩家档。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {PP:P,G,env}=require('./test-desktop-geometry.cjs').models();
const dir=process.argv[2],report={desktop:[],lake:{},reopen:{}};
let now=100,seed=194693,card,caption,popup,cardPixels=0;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(const file of ['basinSurvey','watershed','biome','fisheries','fishdex','angling','aqua3d']){
  require('../renderer/js/'+file+'.js');
}
const A=P.ANGLING,D=P.FISHDEX,F=P.FISHERY,B=P.BIOME;
let e={bag:{bait_blood:24},metro:{watershed:P.WATERSHED.create(3,1974144)}};
G.save.econ=e;G.pets=[];G.isle=false;
P.econ={E:()=>e,give:(id,n)=>{
  const next=(e.bag[id]||0)+n;
  assert(next>=0,id+' 数量不能为负');
  e.bag[id]=next;return true;
}};
P.fx=()=>{};
P.hud={pop:el=>{popup=el;el.isConnected=true;},close:()=>{if(popup)popup.isConnected=false;popup=null;}};
const baseCanvas=document.createElement;
const ui={appendChild:el=>{card=el;el.isConnected=true;}};
document.getElementById=id=>id==='ui'?ui:null;
document.querySelector=query=>query.includes(',')?null:query.startsWith('.fishcard')?card:query.startsWith('.tidepick')?popup:null;
document.createElement=tag=>{
  if(tag==='canvas'){
    const el=baseCanvas(),context=el.getContext('2d');
    context.createImageData=(w,h)=>new ImageData(w,h);
    el.style={};
    return el;
  }
  return {
    style:{},dataset:{},classList:{add(){},remove(){}},isConnected:false,
    setAttribute(k,v){this[k]=v;},addEventListener(k,f){this[k]=f;},
    getBoundingClientRect(){return {width:184,height:144};},
    remove(){if(card===this)card=null;this.isConnected=false;},
    querySelector(k){
      if(k==='[data-release]')return {checked:false};
      if(k==='canvas')return {style:{},getContext:()=>({drawImage:cv=>{cardPixels=cv.pixels;}})};
      return null;
    }
  };
};
global.requestAnimationFrame=f=>f();
global.setTimeout=()=>0;
global.performance={now:()=>now};
const noop=()=>{};
const ctx=new Proxy({measureText:t=>({width:t.length*11}),fillText:t=>{caption=t;}},{
  get(obj,key){return obj[key]??noop;}
});
const actor={
  x:80,y:610,floor:650,d:{id:'cat'},n:{fun:2},action:'idle',doorBusy:()=>false,jolt:noop,
  goto(x,far,lane){assert(Number.isFinite(x)&&lane>=0&&lane<=1);this.x=x;},
  interrupt(){
    if(this.runner)this.runner.return();
    this.runner=null;this.action='idle';
  },
  run(key,generator){
    this.action=key;this.runner=generator.call(this);
    this.runner.next();this.runner.next();
  }
};
G.pets.push(actor);P.mainPet=()=>actor;
function water(id){
  G.save.settings.scene=id;
  const {L}=P.scene.layout(),V=L.v,g=P.scene.geo();
  assert(P.scene.active()&&L.scene===id&&V.fishPixels.length);
  const actual=[];
  for(const index of V.fishPixels){
    const x=V.cx0+V.p*((index%V.cw)+.5),y=g.y0+V.p*(Math.floor(index/V.cw)+.5);
    const hit=P.scene.hot(x,y)?.water;
    if(!hit)continue;
    const h=F.place(id,{...hit,desktop:true});
    if(h.closed||!F.room(h,D.BY.caver))continue;
    actual.push({...hit,h});
  }
  assert(actual.length>100,id+' 找不到足够的实心可点水面');
  const p=actual[Math.floor(actual.length/2)];
  assert.equal(p.scene,id);
  assert.equal(p.kind,'cave');
  return {p,visible:V.fishPixels.length,actual:actual.length};
}

function deskCast(id){
  const {p,visible,actual}=water(id);
  const {x,y,h}=p,click=()=>{
    const hot=P.scene.hot(x,y);
    assert.equal(hot?.water?.scene,id);
    P.scene.click(hot);
  };
  const n0=e.bag.bait_blood,s=B.get(id),before=s.shoal;
  let f,tries=0;
  for(;tries<100;tries++){
    click();
    assert(popup?.isConnected&&popup.dataset.desk===id);
    assert.match(popup.innerHTML,/data-b="blood"/);
    assert.match(popup.innerHTML,/月砂盲鱼/);
    const button={dataset:{b:'blood'},hasAttribute:()=>false};
    popup.click({target:{closest:key=>key==='button'?button:null}});
    f=A.active();
    assert(f&&f.ph==='fly'&&f.sp&&f.scene===id&&f.bait==='blood');
    if(f.sp.id==='caver')break;
    click();
    assert(!A.active()&&e.bag.bait_blood===n0,'收回空钩不应耗饵');
  }
  assert.equal(f.sp.id,'caver');
  assert(f.body.cm>=f.sp.size[0]&&f.body.cm<=F.room(h,f.sp));
  assert(Math.hypot(f.shoreX-x,f.shoreY-y)>2);
  const frame=t=>{now=t;A.drawDesktop(ctx,now/1000);};
  frame(f.t0+601);assert.equal(f.ph,'wait');
  frame(f.come);assert.equal(f.ph,'come');
  frame(f.arrive);
  for(let k=0;f.ph==='nibble'&&k<8;k++)frame(f.probe+.1);
  assert.equal(f.ph,'bite');assert.match(caption,/收竿/);
  card=null;cardPixels=0;click();
  assert(!A.active()&&actor.action==='idle');
  assert.match(card.innerHTML,/月砂盲鱼/);assert.match(card.innerHTML,/已放流/);
  assert.doesNotMatch(card.innerHTML,/鲜鱼|遗物|古城/);
  assert(cardPixels>300,'没有实际渲染的卡片鱼体');
  assert.equal(card.dataset.desk,id);
  assert.equal(e.dex.caver.site,id);assert.equal(e.dex.caver.water,'cave');
  assert.equal(e.bag.bait_blood,n0-1);
  assert.equal(e.bag.fish_fresh,undefined);assert.equal(e.bag.bait_minnow,undefined);
  assert.equal(s.shoal,before);
  assert.equal(A.reel(f,actor),null);assert.equal(e.bag.bait_blood,n0-1);
  const r={id,season:env.season,visible,actual,area:h.area,depth:h.depth,volume:h.volume,
    aim:[p.u,p.v],pixel:[x,y],shore:[f.shoreX,f.shoreY],cm:f.body.cm,casts:tries+1,cardPixels};
  report.desktop.push(r);
  card.remove();now+=2000;
}
for(const season of ['summer','winter']){
  env.season=season;
  for(const id of ['undergrove','cave'])deskCast(id);
}
assert.equal(e.dex.caver.n,report.desktop.length);
assert.equal(e.dex.caver.waters.cave,e.dex.caver.n);

const world=require('./survey-fisheries.cjs').ground();
P.DEST=world.DEST;P.CITY=world.CITY;
const lake=B.get('lake'),daylight=['dawn','day'],night=['dusk','night'];
const points=(id,[u,v])=>({scene:id,kind:A.kindOf(id),u,v,firstPerson:true,letGo:true});
const deep=points('lake',A.bankList('lake')[0].aim);
const shallow=points('lake',[22.277,27.33]),spring=points('home',A.bankList('home')[0].aim);
const available=p=>D.pool(p.kind,p.scene,p).map(([f])=>f.id);
assert(F.place('lake',deep).depth>6.4);
assert(F.place('lake',shallow).depth>1.35&&F.place('lake',shallow).depth<3.7);
for(const phase of [...daylight,...night]){
  env.time.phase=phase;
  const hasNight=night.includes(phase),pool=available(deep),near=available(shallow),home=available(spring);
  assert.equal(pool.includes('mooneel'),hasNight);
  assert.equal(near.includes('glowfish'),hasNight);
  assert(!pool.includes('glowfish')&&!near.includes('mooneel'));
  assert(home.includes('medaka'));
  for(const k of ['glowfish','mooneel','caver'])assert(!home.includes(k));
}
function getBite(point,fish,bait){
  const item=D.BAIT[bait].item;
  assert(P.econ.give(item,1));
  const before=e.bag[item];
  for(let i=1;i<=2400;i++){
    const line=A.start(point,bait,now);
    assert(line&&!line.closed);
    if(line.sp.id!==fish){
      assert.equal(A.reel(line,actor,now+5),null);
      assert.equal(e.bag[item],before);
      continue;
    }
    for(now of [line.t0+601,line.come,line.arrive])A.tick(line,now);
    for(let j=0;line.ph==='nibble'&&j<10;j++)A.tick(line,now=line.probe+.1);
    assert.equal(line.ph,'bite');
    return {line,casts:i,item,before};
  }
  assert.fail('真实鱼群抽取不到 '+fish);
}
function release(point,fish,bait,cache=report.lake){
  const site=point.scene,population=B.get(site);
  const stock=population.shoal,freed=population.freed;
  const {line,casts,item,before}=getBite(point,fish,bait);
  assert(line.body.cm>=line.sp.size[0]&&line.body.cm<=F.room(F.place(site,point),line.sp));
  const catch0=A.reel(line,actor,now);
  assert.equal(catch0.id,fish);assert(catch0.release);
  assert.equal(e.bag[item],before-1);
  assert.equal(population.shoal,stock);assert.equal(population.freed,freed+1);
  assert.equal(A.reel(line,actor,now),null);
  assert.equal(e.dex[fish].water,point.kind);assert.equal(e.dex[fish].site,site);
  assert.equal(e.bag.fish_fresh,undefined);
  assert.match(line.receipt.reward,/已放流/);
  cache[fish]={u:point.u,v:point.v,depth:F.place(site,point).depth,cm:line.body.cm,casts,receipt:line.receipt.reward};
}
release(deep,'mooneel','minnow');
release(shallow,'glowfish','blood');
for(const [point,key,drained] of [[deep,'mooneel',{shoal:.51,fry:0}],[shallow,'glowfish',{siltFood:0,algae:0}],[deep,'mooneel',{air:.27}]]){
  const old={...lake};
  Object.assign(lake,drained);
  assert.equal(F.room(F.place('lake',point),D.BY[key]),0);
  assert(!available(point).includes(key));
  Object.assign(lake,old);
}
// 咬钩后环境已经恶化，收竿时必须保住原来的鱼饵。
const {line,item,before}=getBite(shallow,'glowfish','blood'),air=lake.air;
lake.air=.01;
assert.equal(A.reel(line,actor,now),null);assert.equal(e.bag[item],before);
lake.air=air;
const progress=JSON.stringify(e.dex);
for(const id of ['glowfish','mooneel','caver']){
  const old=e.dex[id];
  old.water='pond';old.site='home';old.n++;old.waters.pond=1;
}
const raw=JSON.stringify(e);
e=JSON.parse(raw);G.save.econ=e;
const html=D.html();
assert.equal((html.match(/旧渔获/g)||[]).length,3);
assert(!/古城之池|古池钓台|地下旧城/.test(html));
assert.equal(JSON.stringify(e),raw);
for(const [id,q] of Object.entries(JSON.parse(progress))){
  const r=e.dex[id];
  assert.equal(r.best,q.best);assert.equal(r.n,q.n+1);
  assert.equal(r.waters[q.water],q.waters[q.water]);
  assert.equal(r.waters.pond,1);
}
report.reopen={fish:Object.keys(e.dex),recordCount:Object.values(e.dex).reduce((n,q)=>n+q.n,0),oldLabels:3};
// 另从地图实际投钩点出发。夜间湖湾、终年雪境的深冰穴和浅冰缘都跑完整收放，不只查理论容量。
report.marked={};
const west=points('lake',A.bankList('lake').find(b=>b.name==='西湾钓石').aim);
env.time.phase='day';assert(!available(west).includes('glowfish'));
env.time.phase='night';assert(available(west).includes('glowfish'));release(west,'glowfish','blood',report.marked);
env.time.phase='day';env.season='winter';
const ice=A.bankList('antarctic').map(q=>({...points('antarctic',q.aim),ice:true}));
assert.equal(ice.length,2);assert(available(ice[0]).includes('silvercod'));
assert(!available(ice[1]).includes('silvercod')&&available(ice[1]).includes('icefish'));
release(ice[0],'silvercod','minnow',report.marked);
release(ice[1],'icefish','blood',report.marked);
if(dir){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'angling-springs.json'),JSON.stringify(report,null,2));}
console.log('PASS',report.desktop.map(q=>[q.id,q.actual,q.cm]),report.lake,report.reopen);
