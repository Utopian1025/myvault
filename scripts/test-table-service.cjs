// node scripts/test-table-service.cjs OUT [物种或 all] [菜品] [每秒帧数] [--survey] [--bite] [--grasp] [--seat] [--chairs=1,4] [--seat-cycle] [--stand] [--stand-rate=60] [--back] [--high-back] [--stand-yaw=1.3] [--keep] [--face] [--times=.61,.63,.65] [--verify-tree] [--progress]
// 测真实转腕和勺边、耳根、杯身；测汤勺不能与碗、手、头交面。食物另计，不当作器具。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,pet,make,pair}=require('./inspect-traveler.cjs')();
const {gearCrossing,crossing}=require('./vessel-crossings.cjs');
const {surface,fingers,local}=require('./contact-surface.cjs');
const [out,requested='hippo,cat,marmot',menu='carrotsoup,melonslush',rate='0']=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const names=requested==='all'?Object.keys(P.SPECIES):requested.split(','),dishes=menu.split(',');
const all=process.argv.includes('--bite'),grasp=process.argv.includes('--grasp');
assert(out&&+rate>=0&&+rate<150);fs.mkdirSync(out,{recursive:true});
const seat=process.argv.includes('--seat'),stations=new Map();
const castle=seat&&require('./isolated-castle.cjs')().P,place=castle&&castle.FORT.FIX.find(q=>q.id===143);
const chairs=seat?(process.argv.find(v=>v.startsWith('--chairs='))?.slice(9)||'1').split(',').map(Number):[-1];
let set;
function actualTable(){
  // 用两侧中座的中点求桌心，按实际家具函数取出桌椅、铺巾和器具。
  // 三角形只保存一份。六席分别转整张桌椅而非复制六份相同几何。
  const m=new castle.g3.Mesh(),a=place.chairs[1],b=place.chairs[4],R=a.yaw;
  const x=(a.u+b.u)/2,y=(a.v+b.v)/2;
  const floor=castle.FORT.Z[1],U=castle.FURN;
  U.fixed.mealTable(new U.TM(m,0,0,1,floor));
  const first=m.m.length;
  // 包含本人和邻座；保留高靠背作为故意放错场景的负对照。
  for(const [j,spot] of place.chairs.entries()){
    const dx=spot.u-x,dy=spot.v-y;
    const X=dx*Math.cos(R)+dy*Math.sin(R),Y=dy*Math.cos(R)-dx*Math.sin(R);
    const seatForm=process.argv.includes('--high-back')?U.fixed.mealChair:U.fixed.mealStool;
    seatForm(new U.TM(m,X,Y,Math.cos(spot.yaw-R)>0?3:1,floor),j%3);
  }
  const xyz=new Float32Array(m.p.length),at={yaw:R,origin:[x,y,floor]},samples=[];
  for(let i=0;i<xyz.length;i+=3){
    const u=x+m.p[i]*Math.cos(R)-m.p[i+1]*Math.sin(R),v=y+m.p[i]*Math.sin(R)+m.p[i+1]*Math.cos(R);
    const point=[u,v,m.p[i+2]];
    const [forward,right,up]=P.EQUIPMENT.local(at,point);
    xyz[i]=right;xyz[i+1]=up;xyz[i+2]=forward;
    if(i%3105===0)samples.push({i,point});
  }
  const parts={};
  if(process.argv.includes('--back')){
    const indices={桌面与桌脚:[],凳脚与木框:[],软垫:[]};
    for(let j=0;j<m.m.length;j+=3){
      const soft=m.m[j]%32===castle.g3.MAT.cloth;
      indices[j<first?'桌面与桌脚':soft?'软垫':'凳脚与木框'].push(j,j+1,j+2);
    }
    for(const [name,ix] of Object.entries(indices)){
      assert(ix.length>320,'没收集到'+name);
      parts[name]={P:xyz,I:Uint32Array.from(ix)};
    }
  }
  return {at,samples,shape:{P:xyz,I:Uint32Array.from({length:xyz.length/3},(_,i)=>i),parts}};
}
function atTable(f,chair){
  set||=actualTable();
  const turn=set.at.yaw-f.yaw,c=Math.cos(turn),s=Math.sin(turn);
  const g={at:P.EQUIPMENT.local(f,set.at.origin),transform:{k:1,r:[c,0,-s,0,1,0,s,0,c]},shape:set.shape,scale:1};
  if(!stations.has(chair)){
    // 等距抽取这张餐桌上的实面点，与直接转到每个座位空间的结果逐个比对。
    const local=require('./contact-surface.cjs').local(g);
    let miss=0;
    for(const {i,point} of set.samples){
      const q=local(P.EQUIPMENT.local(f,point));
      miss=Math.max(miss,...q.map((v,j)=>Math.abs(v-g.shape.P[i+j])));
    }
    assert(miss<1e-6,'餐桌转动与真实座位不一致 '+chair);
    stations.set(chair,miss);
    (stats.seatMiss||={})[chair]=miss;
  }
  return g;
}
const refit=!process.argv.includes('--full-tree'),verify=process.argv.includes('--verify-tree');
const stats={refit,treePairs:0,species:names.length,dishes,chairs,frames:0,views:0,crossings:0,grips:0,tests:{},hits:{},errors:0};
if(verify){
  // 同一份拓扑先整体远离，随后把八处不相邻的三角移过另一片三角，再移出。
  // 只读上次树的根边界、只更新一层或更新了边界却未换顶点都会漏报。
  const count=83,base=new Float32Array(9*count),shell=new Float32Array(9*count);
  for(let j=0;j<count;j++){
    const x=5*j;
    base.set([x-.34,-.31,0,x+.21,-.31,0,x,.22,0],9*j);
    shell.set([x+1801,0,-1,x+1802,0,-1,x+1801,0,1],9*j);
  }
  const I=Uint16Array.from({length:3*count},(_,j)=>j);
  const wrap=(P,refit)=>({at:[0,0,0],transform:{k:1,r:[1,0,0,0,1,0,0,0,1]},shape:{P,I,refit},scale:1});
  const result=stats.rebuild=[];
  for(const n of [0,8,2,0,83,0]){
    const pos=shell.slice();
    for(let j=0;j<n;j++){
      const x=5*((j*47+17)%count);
      pos.set([x-.29,0,-1,x+.32,0,-1,x,0,1],9*((j*43+13)%count));
    }
    const fresh=gearCrossing(wrap(base,false),wrap(pos,false));
    const cached=gearCrossing(wrap(base,false),wrap(pos,true));
    assert.equal(cached.count,fresh.count,'变形后重建树与更新边界不一致');
    assert.equal(cached.count,n,'错过了预设的穿插或发生误判');
    result.push(cached.count);
  }
}
const norm=v=>Math.hypot(...v);
const near=(a,b)=>norm(a.map((x,i)=>x-b[i]));
const times=new Set([0,.182,.341,.448,.652,.828,.884,.891,.897,.969,1.234,1.457]);
for(let j=0;j<1.457*(+rate);j++)times.add(j/rate);
const only=process.argv.find(v=>v.startsWith('--times='))?.slice(8);
const time=only?only.split(',').map(Number):[...times].sort((a,b)=>a-b);
assert(time.length&&time.every(t=>Number.isFinite(t)&&t>=0&&t<=1.6));
const itemQ=(k,kind)=>k.key===kind;
function check(key,ok,value,detail){
  const r=stats.tests[key]||={n:0,min:Infinity,max:-Infinity,bad:0};
  r.n++;
  if(r.min>value){r.min=value;r.low=detail;}
  if(r.max<value){r.max=value;r.high=detail;}
  if(ok&&Number.isFinite(value))return;
  if(!r.bad)r.first=detail;
  r.bad++;stats.errors++;
}
function hit(key,counts,label){
  const row=stats.hits[key]||={n:0,m:0,worst:0,types:{}};
  row.n++;stats.crossings++;
  for(const [name,c] of Object.entries(counts)){
    if(!c.count)continue;
    row.m++;stats.errors++;
    if((row.samples||=[]).length<120)row.samples.push(label+':'+c.where);
    row.types[name]=(row.types[name]||0)+1;
    if(c.count>row.worst)Object.assign(row,{worst:c.count,where:label+'/'+name+':'+c.where});
    row.first??=label+'/'+name+':'+c.where;
  }
}
const leaving=process.argv.includes('--stand');
const approachYaw=Number(process.argv.find(x=>x.startsWith('--stand-yaw='))?.split('=')[1]||0);
const carrying=process.argv.includes('--keep');
assert(Math.abs(approachYaw)<=Math.PI);
const standHz=Number(process.argv.find(x=>x.startsWith('--stand-rate='))?.split('=')[1]||0);
assert(Number.isFinite(standHz)&&standHz>=0&&standHz<=240);
function stepsToSeat(end){
  const keys=new Set([0,.069,.122,.18,.23,.292,.33,.374,.424,.492,.539,.592,end]);
  if(standHz)for(let i=1;i<standHz*end;i++)keys.add(i/standHz);
  return [...keys].sort((a,b)=>a-b);
}
if(leaving)assert(seat,'起身检查需真实桌椅');
function simulate(sp,dish,t,half,chair,state='bite'){
  const p=pet(sp),h={kind:'dine',meal:true,pickled:false,dish:'d_'+dish,half,state:'bite',time:t,t:t+2,yaw:.714,pitch:-.353,contact:t>=.891};
  const spot=seat&&place.chairs[chair];
  if(seat){
    h.yaw=spot.yaw+(state==='bite'?0:approachYaw);h.pitch=-.26317745059330605;
    Object.assign(h,{chair:[spot.u,spot.v,spot.z],face:spot.yaw,seat:true,pr:place,at:place.at});
  }
  const setup={p,yaw:h.yaw,pitch:h.pitch,hearth:h};
  if(state!=='bite'){
    // 距离取真实停靠点，模拟侧身或正面收脚。两排同测，离席时左右手仍须端稳。
    const [u,v]=P.HEARTH.diningSeat(place,spot).at;
    assert(Math.abs(Math.hypot(u-spot.u,v-spot.v)-1.08)<.000001);
    setup.q={u,v,z:castle.FORT.Z[1],lv:1};
    if(carrying&&state==='rise')h.carryMeal=true;
    h.at=[setup.q.u,setup.q.v,setup.q.z];
    Object.assign(h,{t:state==='plate'?t:4+t,state,time:t,contact:false});
  }
  const a=make(setup,{t:h.t+.64,dt:1/48});
  const f=a.frame,skin=P.FOLK_BODY.clothPose(f),label=sp+'/'+dish+(half?'-半':'')+(seat?'@'+chair:'')+'/'+(state!=='bite'?state+'/':'')+t.toFixed(4);
  const head=(f.face||P.FOLK_FACES.pose(p,f.rig.style.width,f.headMove)).headMesh;
  const coords=new Float32Array(head.P.length);
  for(let j=0;j<coords.length;j+=3){coords[j]=head.P[j+1];coords[j+1]=head.P[j+2];coords[j+2]=head.P[j];}
  const shell={at:[0,0,0],transform:{k:1,r:[1,0,0,0,1,0,0,0,1]},shape:{P:coords,I:head.t.I,refit},scale:1};
  const plate=a.objects[0],cup=itemQ(plate,'beaker'),spoon=a.objects.find(v=>itemQ(v,'spoon')||itemQ(v,'fork'));
  assert(cup||itemQ(plate,'bowl')||itemQ(plate,'plate'));
  if(process.argv.includes('--trace')){
    const rel=xyz=>{
      const yaw=f.yaw-spot.yaw,d=2.83/1.155,dx=(f.origin[0]-spot.u)*d,dy=(f.origin[1]-spot.v)*d;
      return [xyz[0]*Math.cos(yaw)-xyz[1]*Math.sin(yaw)+dx*Math.cos(spot.yaw)+dy*Math.sin(spot.yaw),
        xyz[0]*Math.sin(yaw)+xyz[1]*Math.cos(yaw)-dx*Math.sin(spot.yaw)+dy*Math.cos(spot.yaw),xyz[2]+f.origin[2]].map(x=>+x.toFixed(3));
    };
    (stats.trace??=[]).push({label,origin:f.origin.map(x=>+x.toFixed(3)),plate:rel(plate.at),spoon:spoon&&rel(spoon.at),
      shoulders:rel(f.shoulders[0]),wrist:rel(f.wrists[0]),palm:rel(f.fore[0]),soles:f.hind.map(rel)});
  }
  if(state!=='bite'){
    assert(spoon||cup,'餐具消失 '+label);
    if(state!=='plate'&&!h.carryMeal)assert.deepEqual(Array.from(a.objects,o=>o.key),cup?['beaker']:[plate.key,spoon.key],'离席后食物仍在 '+label);
    for(const gap of a.contact)check('手与餐具交接',gap>=0&&gap<.004,gap,label);
  }
  if(t===0||t===.884){pair(a);stats.views++;}
  stats.frames++;
  for(const o of [plate,spoon].filter(Boolean)){
    const k=o.key;
    hit(k+'/手',crossing(skin,o,false,false),label);
    if(state!=='bite'||(t>.492&&t<1.26))hit(k+'/头',{head:gearCrossing(shell,o)},label);
  }
  if(seat){
    if(state==='bite'||state==='empty'||state==='rise'&&!t||state==='plate'&&t>=.67){
      // 坐骨仍落在承重的软垫顶面。小体型往前挪半个掌宽，小腿才能自然垂过凳沿。
      const dx=f.origin[0]-spot.u,dy=f.origin[1]-spot.v;
      const side=dy*Math.cos(spot.yaw)-dx*Math.sin(spot.yaw),ahead=dy*Math.sin(spot.yaw)+dx*Math.cos(spot.yaw);
      const advance=f.move.rest.offset*1.155/2.83;
      assert(near(f.origin,[spot.u+Math.cos(spot.yaw)*advance,spot.v+Math.sin(spot.yaw)*advance,spot.z])<.001,'没有对上座位');
      assert(Math.abs(f.origin[2]-spot.z)<.001&&Math.abs(side)<.001&&ahead>=0&&ahead<.189,'未到座面');
    }
    if(state==='rise'&&t>=.63||state==='plate'&&!t)assert(near(f.origin,h.at)<.001,'离座未落脚');
    const set=atTable(f,chair);
    hit('固定餐桌/手',crossing(skin,set,false,false),label);
    hit('固定餐桌/盘杯',{ware:gearCrossing(plate,set)},label);
    if(spoon)hit('固定餐桌/勺',{tool:gearCrossing(spoon,set)},label);
    if(process.argv.includes('--back')){
      // 拿真实三角形查凳脚、弯枨、桌下和六个席位。软垫可承重，硬木不允许穿插。
      // 另外记录垫面接触，以免滑过凳面或踩穿。头部单独经过同一个局部变换。
      const st=set.shape,pos=new Float32Array(skin.P.length);
      for(let j=0;j<pos.length;j+=3){pos[j]=skin.P[j+1];pos[j+1]=skin.P[j+2];pos[j+2]=skin.P[j];}
      const whole={...shell,shape:{P:pos,I:skin.t.I}};
      for(const [name,indices] of Object.entries(st.parts)){
        const timber={...set,shape:indices},cut=gearCrossing(whole,timber);
        const k=cut.count?+cut.where.split('×')[0]:0;
        const part=skin.t.slots[skin.t.muscle[skin.t.I[k*3]]];
        const key=name+'/身体';
        if(name==='软垫'&&cut.count){
          const by=stats.soft||={};
          const c=by[part]||={n:0,first:label};
          c.n++;c.last=label;
        }
        const clearance={head:gearCrossing(shell,timber)};
        if(name!=='软垫')clearance[part||'衣物']=cut;
        hit(key,clearance,label);
      }
    }  }
  if(process.argv.includes('--face')&&t>.57&&t<1.206){
    const cuts=crossing(skin,shell,false,false);
    if(verify){
      const raw=crossing(skin,{...shell,shape:{...shell.shape,refit:false}},false,false);
      assert.deepEqual(Object.keys(cuts).sort(),Object.keys(raw).sort());
      for(const [k,v] of Object.entries(raw))assert.equal(cuts[k].count,v.count,label+' 交面数发生变化');
      stats.treePairs++;
    }
    hit('手和脸',cuts,label);
  }
  if(spoon)hit('勺和盘',{basin:gearCrossing(spoon,plate)},label);
  if((cup||spoon)&&!process.argv.includes('--quick')&&(grasp||t===0||t===.884)){
    const sides=cup?[0,1]:[1];
    for(const j of sides){
      const obj=cup?plate:spoon;
      const d=fingers(skin,j,surface(obj,cup?(j===0?'left':'right'):undefined));
      const key=obj.key+'/'+(j?'右':'左')+'/';
      check(key+'指侧贴合',d.hand<.014,d.hand,label);stats.grips++;
      check(key+'指腹',d.digits<.023,d.digits,label);
      check(key+'拇指',d.thumb<.026,d.thumb,label);
    }
  }
  if(spoon&&t>=.855&&t<=.953){
    const d=surface(spoon)(f.mouth);
    if(spoon.key==='fork')check('叉齿与唇有间距',d>.013&&d<.19,d,label);
    else check('勺口至唇',d<.046,d,label);
  }
}
// 指定六席轮换时，每次完整起勺到落勺保持同一座。三份整餐和三份半餐正好取遍六张椅子。
const cycling=process.argv.includes('--seat-cycle');
if(cycling)assert(seat&&all&&chairs.length===dishes.length*2&&new Set(chairs).size===chairs.length);
stats.cycling=cycling;stats.bySeat={};stats.carrying=carrying;stats.standYaw=approachYaw;stats.standHz=standHz;
for(const [index,sp] of names.entries())for(const [dishID,dish] of dishes.entries()){
  for(const half of all?[false,true]:[false]){
    const chosen=cycling?[chairs[(index+2*dishID+Number(half))%chairs.length]]:chairs;
    for(const chair of chosen){
      const step=(t,s)=>{
        stats.bySeat[chair]=(stats.bySeat[chair]||0)+1;
        simulate(sp,dish,t,half,chair,s);
      };
      for(const t of time)step(t);
      if(leaving){
        if(half)step(.27,'empty');
        for(const t of stepsToSeat(half?.63:.67))step(t,half?'rise':'plate');
      }
    }
  }
  global.gc?.();
  if(process.argv.includes('--progress'))fs.appendFileSync(path.join(out,'at.txt'),sp+'/'+dish+' '+stats.frames+' '+stats.errors+' '+new Date().toISOString()+'\n');
}
fs.writeFileSync(path.join(out,'service.json'),JSON.stringify(stats,null,2)+'\n');
console.log(JSON.stringify({...stats,tests:Object.fromEntries(Object.entries(stats.tests).map(([k,v])=>[k,[v.n,v.bad,v.max]])),
  hits:Object.fromEntries(Object.entries(stats.hits).map(([k,v])=>[k,[v.n,v.m,v.where]]))}));
if(!process.argv.includes('--survey'))assert.equal(stats.errors,0,'餐具仍有问题');
