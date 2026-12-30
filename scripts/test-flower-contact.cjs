// node scripts/test-flower-contact.cjs cat,chick,monkey OUT --rig
// 使用正式植株、釉盆、皮肤和器具实面。坐标从四个盆前站位读取，花蕊高度以土面为准。
// 默认抓取接触、换手、落篮的关键帧。--all-pots 重放所有站距，--dense 补每秒 48 帧。
// --rim 只扫采摘转入小筐的 0.769～0.815，和 --rig 一起用能额外查臂、袖与提耳。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const kit=require('./inspect-traveler.cjs')(),{ctx,P,pet,load,step,pair}=kit;
const {crossing,gearCrossing}=require('./vessel-crossings.cjs');
const {local,fingers,surface}=require('./contact-surface.cjs');
// 城堡桌椅与过道从家具模块读取实物尺寸，须与正式载入顺序相同。
if(!P.FURN)load('furn');
load('fort_city');
// 只在独立场景中公开两段已经被正式生成器调用的内层几何，避免为一盆空土重建整岛。
const file=path.join(__dirname,'../renderer/js/fort.js');
vm.runInContext(fs.readFileSync(file,'utf8').replace('PP.FORT = {','PP.FORT = {nurseryPot,petalsInPot,potContents,'),ctx,{filename:file});
const F=P.FORT,E=P.EQUIPMENT,T=P.TRAVEL_KIT,K=2.83/1.155;
const stages={pollinate:2,pick:3,sow:0,water:0};
// 从正式动作读取时长和结算分界。只在锁定姿势的测试里以秒为单位。
const source=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
const selection=source.match(/const \[dur,hit\]=(\{sow:\[[^;]+\})\[verb\]/);
if(!selection)throw Error('未能定位正式花房工序');
const modes=vm.runInNewContext('('+selection[1]+')');
for(const v of Object.values(modes))v[0]/=1000;
const points=F.FIX.filter(p=>p.do==='pot');
const flowers=P.LIFE.RARE_IDS;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s);
const length=v=>Math.hypot(...v),round=v=>+v.toFixed(7);
function point(o,v=[0,0,0]){
  const {r,k,sx=1,sz=1}=o.transform,x=v[0]*sx,y=v[1],z=v[2]*sz;
  return add(o.at,mul([r[2]*x+r[5]*y+r[8]*z,r[0]*x+r[3]*y+r[6]*z,r[1]*x+r[4]*y+r[7]*z],o.scale*k));
}
function solids(tag,draw){
  const m=new P.g3.Mesh();
  draw(m);
  const shape={P:[],I:Array.from(m.w.keys())};
  for(let j=0;j<m.p.length;j+=3)shape.P.push(K*m.p[j],m.p[j+2],K*m.p[j+1]);
  if(shape.P.length!==3*shape.I.length||!shape.P.every(Number.isFinite))throw Error('网格无效 '+tag);
  return {shape,key:tag};
}
function stationary(f,o){
  const s=Math.sin(f.yaw),c=Math.cos(f.yaw);
  return {...o,at:E.local(f,[0,0,0]),scale:1,transform:T.frame([0,0,0],[-s,0,c,0,1,0,c,0,s])};
}
const pots=solids('四只釉盆',m=>points.forEach(p=>F.nurseryPot(m,p.i))),plants=new Map();
function crop(seed,stage,i,spent=false){
  const tag=seed+'/'+stage+'/'+i+(spent?'/spent':'');
  if(!plants.has(tag)){
    const [x,y]=F.GPOTS[i],[u,v]=F.RM.green.c,dir=Math.atan2(v-y,u-x);
    const form=solids(tag,m=>P.CITY.specimen(m,P.LIFE.PL[seed],stage,x,y,F.Z[1]+1.846,dir,.025,null,spent));
    plants.set(tag,form);
  }
  return plants.get(tag);
}
function press(id,seed,t,verb='pollinate',i=0,still=false){
  const {at:[u,v],lv}=points[i],[x,y]=F.GPOTS[i],[a,b]=F.RM.green.c,p=pet(id);
  const q={u,v,z:F.Z[lv]+.25,lv},angle=Math.atan2(b-y,a-x),plant=P.LIFE.PL[seed];
  const top=verb==='pollinate'||verb==='pick',aim=verb==='pick'?P.CITY.harvestPoint:P.CITY.flowerPoint;
  const z=F.Z[1]+1.846,[dur,hit]=modes[verb];
  const target=top?aim(plant,stages[verb],x,y,z,angle):[x,y,verb==='water'?z+.027:F.Z[1]+F.bedLevel(plant.aquatic,false)];
  const yaw=Math.atan2(target[1]-v,target[0]-u);
  const pitch=Math.atan2(target[2]-q.z-P.PROTAGONIST.eyeLevel(p),Math.hypot(target[0]-u,target[1]-v)*K);
  const work={k:'flower',verb,seed,i,still,target,hit,site:{u:target[0],v:target[1]},axis:verb==='pollinate'?P.CITY.flowerAxis(plant,angle):null};
  const fp={p,q,work,yaw,pitch},pose={kind:'use',action:verb,dur,el:t*dur};
  const {a:actor}=step(id,verb,t*dur,t,fp,{snap:true,pose});
  const f=actor.frame,all=actor.objects,get=k=>all.find(o=>o.key===k);
  const pad=all.filter(o=>o.key==='pickerPad'),basket=get('basket'),held=get('grain')||get('sprout-'+seed);
  // 种子已经记账，但植株在正式绘制里等夹子退出才露出泥面。
  const dirty=verb==='sow'?t>=.948:verb==='pick'?t<hit:true;
  const spent=verb==='pick'&&t>=hit&&seed==='lotus';
  const plantMesh=dirty||spent?stationary(f,crop(seed,stages[verb],i,spent)):null;
  return {id,seed,t,verb,i,hit,actor,f,all,get,held,pad,basket,target,site:E.local(f,target),plant:plantMesh,vase:stationary(f,pots)};
}
const stats={frames:0,slots:{},paired:0,pollen:0,picker:0,soil:0,transfer:0,presses:0,plant:0,props:0,checks:0,
  maxTip:0,maxSeed:0,maxStalk:0,maxBasket:0,maxHand:0,maxRod:0,minRod:50},errors={};
function note(label,a,extra){
  const b=errors[label]??={n:0,first:[],range:[1,0],ids:{}};
  b.n++;b.ids[a.seed]=(b.ids[a.seed]||0)+1;
  if(b.first.length<5)b.first.push([a.verb,a.id,a.seed,a.i,a.t,extra]);
  b.range=[Math.min(b.range[0],a.t),Math.max(b.range[1],a.t)];
}
const hi=(tag,v)=>{stats[tag]=Math.max(stats[tag],round(v));};
function cut(a,obj,body,label){
  const c=gearCrossing(obj,body);stats.checks++;
  if(c.count)note(label+'/'+obj.key,a,[c.where,c.count]);
  return c.count;
}
function actual(a,rig){
  const {t,hit,verb,all,pad,plant,vase,site,get,basket,held,actor}=a;
  const pollen=verb==='pollinate',pick=verb==='pick',sow=verb==='sow',ready=Math.abs(t-hit)<1e-8;
  const hand=get(pollen?'filbert':verb==='water'?'can':'pickerGrip'),pole=get('pickingCane');
  stats.frames++;stats.slots[verb]=(stats.slots[verb]||0)+1;
  if(!hand||verb!=='water'&&!pole||!pollen&&verb!=='water'&&(!basket||pad.length!==2)){
    note('缺少器具',a,all.map(o=>o.key));return;
  }
  if(pole){
    const len=length(sub(point(pole,[0,0,1]),pole.at));
    hi('maxRod',len);stats.minRod=Math.min(stats.minRod,round(len));
    const origin=point(hand,pollen?[0,.58,.314]:[0,.559,.349]);
    if(length(sub(pole.at,origin))>1e-5)note('脱柄',a,length(sub(pole.at,origin)));
  }
  if(pollen&&ready){
    const brush=get('filbertTip'),tip=point(brush,[0,.737,0]),gap=length(sub(tip,site));
    const c=gearCrossing(brush,plant);
    hi('maxTip',gap);stats.pollen++;
    if(gap>.029||!c.count)note('软毫未沾花蕊',a,[gap,c]);
  }
  if(pick&&t<hit&&hit-t<=.001){
    const press=pad.map(o=>gearCrossing(o,plant).count);
    const d=length(sub(mul(add(pad[0].at,pad[1].at),.5),site));
    hi('maxStalk',d);stats.picker++;
    if(d>.042||!press.some(Boolean))note('采摘夹脱离植株',a,[d,press]);
  }
  if(sow&&hit>t&&hit-t<=.001&&held){
    const edges=[];
    for(let j=0;j<held.shape.P.length;j+=3)edges.push(point(held,held.shape.P.slice(j,j+3))[2]);
    const soil=Math.min(...edges)-site[2];
    hi('maxSeed',Math.abs(soil));stats.soil++;
    if(Math.abs(soil)>.003)note('落土高度错误',a,soil);
  }
  if((pick||sow)&&!!held!==(pick?t>=hit:t<hit))note('交接时序错误',a);
  if(sow&&t>=hit&&t<.948){
    const sown=get('sown');
    if(!sown)note('松夹后种子不见了',a);
    else{
      for(const face of pad)cut(a,face,sown,'退夹时卡住种子');
      if(ready){
        let floor=Infinity;
        for(let j=0;j<sown.shape.P.length;j+=3)floor=Math.min(floor,point(sown,sown.shape.P.slice(j,j+3))[2]);
        const bottom=floor-site[2];
        if(Math.abs(bottom)>.003||length(sub(sown.at,add(site,[0,0,.118*sown.scale])))>.002)note('种子交接偏离落点',a,bottom);
      }
    }
  }
  if(held&&(pick||sow)){
    if(pick?t>hit+.253:t<.14){
      const toTray=local(basket);
      let y=Infinity;
      for(let j=0;j<held.shape.P.length;j+=3)y=Math.min(y,toTray(point(held,held.shape.P.slice(j,j+3)))[1]);
      stats.transfer++;hi('maxBasket',Math.abs(y+.103));
      if(Math.abs(y+.103)>.003)note('货物未落在篮底',a,y);
    }
    if(pick?t<=hit+.238:t>=.219&&t<=hit-.049){
      const grab=pad.map(o=>gearCrossing(o,held).count);
      stats.presses++;
      if(grab.some(n=>!n))note('夹持缺一侧实面',a,grab);
    }
    for(const member of all)if(member.key.startsWith('picker')&&member.key!=='pickerPad'||member.key==='pickingCane'){
      cut(a,member,held,'夹臂穿过收成');
    }
    if(pick&&t>=hit+.32){
      for(const p of pad)cut(a,p,held,'取夹擦碰篮内植物');
    }
    cut(a,held,basket,'篮内穿插');
  }
  if(!rig)return;
  const skin=P.FOLK_BODY.clothPose(a.f);
  for(const obj of [...all,vase,plant]){
    if(!obj||pollen&&obj.key==='grain')continue;
    const r=crossing(skin,obj,false,false);
    stats.props++;
    for(const part of Object.values(r))note('手臂穿插/'+(obj===plant?'植株':obj.key),a,[part.where,part.count]);
    if(obj===vase||obj===plant)continue;
    cut(a,obj,vase,'触碰陶盆');
    if(basket&&obj!==basket&&obj!==held)cut(a,obj,basket,'夹头穿篮');
    if(plant&&(pick&&t>=hit||!['pickerRib','pickerPad','pickerPin','filbertTip','grain','drop'].includes(obj.key))){
      stats.plant++;
      cut(a,obj,plant,'杆身穿过植株');
    }
  }
  if(ready){
    // 量到木柄/提耳真实三角面，不能把半径常数当成握持证据。
    for(const [side,object,part] of [[1,hand],[0,basket,'left']]){
      if(!object)continue;
      const {hand:h,thumb,digits}=fingers(skin,side,surface(object,part));
      hi('maxHand',Math.max(h,thumb,digits));
      if(Math.max(h,thumb,digits)>.009)note('手指离开握具/'+object.key,a,[side,h,thumb,digits]);
    }
    pair(actor);stats.paired++;
  }
}

function phases(verb,dense,quick){
  const [dur,hit]=modes[verb],core={
    pick:[.105,.242,.446,hit-.0001,hit,hit+.08,hit+.177,.782,.786,.789,.793,.797,hit+.242,hit+.293,.911,.966],
    pollinate:[.238,.38,.421,hit,.588,.796],
    sow:[.12,.219,.413,.582,.706,hit-.0001,hit,.922],
    water:[.235,.421,hit,.677]
  }[verb];
  const list=quick?({pick:[hit-.0001,hit,.883],pollinate:[hit],sow:[.128,.473,hit-.0001],water:[hit]})[verb]:core;
  return Array.from(new Set([...list,...(dense?Array.from({length:Math.ceil(dur*48)+1},(_,i)=>i/Math.ceil(dur*48)):[])])).sort((a,b)=>a-b);
}
function run(){
  const args=process.argv.slice(2),rig=args.includes('--rig'),dense=args.includes('--dense'),quick=args.includes('--quick');
  const names=args[0]==='all'?Object.keys(P.SPECIES):(args[0]||'cat').split(','),file=args[1];
  const seeds=args.find(x=>x.startsWith('--plants='))?.slice(9).split(',')||flowers;
  const rim=args.includes('--rim');
  const jobs=rim?['pick']:args.find(x=>x.startsWith('--verbs='))?.slice(8).split(',')||Object.keys(modes);
  const pots=args.includes('--all-pots');
  for(const [j,id] of names.entries()){
    if(!P.SPECIES[id])throw Error('未知主角 '+id);
    for(const verb of jobs){
      const grid=rim?Array.from({length:24},(_,k)=>.769+.002*k):phases(verb,dense,quick);
      for(const [k,seed] of seeds.entries()){
        const plant=P.LIFE.PL[seed];
        if(verb==='pollinate'&&!plant.flowering)continue;
        if(verb==='sow'&&k>0&&!args.includes('--all-seeds'))continue;
        for(const i of (pots?[0,1,2,3]:[(k+j)%4])){
          for(const t of grid)actual(press(id,seed,t,verb,i,args.includes('--still')),rig);
        }
      }
    }
    console.log(id,stats.frames,Object.keys(errors).length);
  }
  const report={names,seeds,jobs,rig,dense,quick,pots,rim,still:args.includes('--still'),stats,errors};
  console.log(JSON.stringify({stats,errors}));
  if(file&&!file.startsWith('--'))fs.writeFileSync(file,JSON.stringify(report,null,2));
  if(Object.keys(errors).length)process.exitCode=1;
}
module.exports={press,actual,stats,errors,point,kit,modes};
if(require.main===module)run();
