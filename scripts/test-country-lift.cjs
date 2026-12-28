// node scripts/test-country-lift.cjs <证据目录> [all|cat,chick] [apple,egg|all] [--dense] [--route] [--winter]
// 按实际产物和使用中的采收杆测试，而不止校验背包与最后一帧。夹垫和拎手检测真实三角面。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const R=require('./inspect-traveler.cjs')(),P=require('./load-landscapes.cjs')(R.ctx);
const {COUNTRY3D:C,TRAVEL_KIT:T,DEST:D,EQUIPMENT:E,g3:G}=P;
const {local,surface,fingers}=require('./contact-surface.cjs');
const {crossing,gearCrossing}=require('./vessel-crossings.cjs');
const out=process.argv[2],dense=process.argv.includes('--dense'),winter=process.argv.includes('--winter');
const ss=process.argv[3]||'cat',cs=process.argv[4]||'apple,egg,carrot,sunflower,corn,melon';
const species=ss==='all'?Object.keys(P.SPECIES):ss.split(',');
const crops=cs==='all'?[...P.LIFE.CROPS_IDS,'apple','pear','peach','egg','sheaf','bundle','feed']:cs.split(',');
const route=process.argv.includes('--route');
// 来自地图实走；特别是桃树西南角，和旧测试正对树干时遇到的枝条不同。
const orchardSeat=[[20.7,29.75],[12.8,27.45],[15.734493,30.665507]];
const report={species,crops,winter,dense,route,poses:0,contacts:0,held:0,transfers:0,posts:0,vertices:0,hardware:0,
  maxGrip:0,maxGap:0,maxTransfer:0,problems:0,issues:[],by:{}};
const n=x=>+x.toFixed(5);
const problem=(where,tag,detail={})=>{
  ++report.problems;
  const sample={...where,tag,...detail};
  if(report.issues.length<22)report.issues.push(sample);
  const row=report.by[tag]||={first:sample,count:0};row.count++;
};
function task(crop,sp){
  const c=['apple','pear','peach'].indexOf(crop),egg=crop==='egg';
  const cereal=crop==='sheaf'||crop==='bundle',feed=crop==='feed';
  const [id,verb,dist]=cereal?['farm',crop==='sheaf'?'wheat':'bundle',3.55]:
    feed?['pasture','feed',2.88]:c>=0?['orchard','fruit',4.15]:egg?['pasture','nest',2.53]:['garden','pick',1.86];
  const site=C.sites(id)[feed?1:Math.max(0,c)];
  let u=site.u,v=site.v+dist,yaw=-Math.PI/2,pitch=-.437;
  if(egg){u=29.043;v=40.98;yaw=-1.225;pitch=-.562;}
  if(feed){u=21.249875;v=30.076085;yaw=-1.5186;pitch=-.59;}
  if(cereal){u=15.510229;v=35.510229;yaw=-Math.PI*.75;}
  if(id==='garden'){v=site.v-dist;yaw=Math.PI/2;pitch=-.774;}
  if(id==='orchard')pitch=.17;
  if(route&&id==='orchard'){
    [u,v]=orchardSeat[c];
    yaw=Math.atan2(site.v-v,site.u-u);
  }
  const floor=D.surfZ(id,u,v),offset=process.argv.find(x=>x.startsWith('--pad='))?.slice(6);
  // 站立点是体素格的上沿，工位则落在同一位置的连续地形上。
  const q={u,v,z:offset==null?Math.ceil(floor*4)*.25:floor+Number(offset),lv:1},p=R.pet(sp);
  const state={crop,stage:feed?1:crop==='bundle'?0:3,stubble:crop==='bundle'},season=winter?'winter':'summer';
  const gather=C.harvestPoint(site,state,q,season);
  const work={k:'country',site,pk:site.pk,id,verb,record:{farm:[{crop}]},gather,origin:[u,v]};
  const fp={q,yaw,pitch,p,work};
  return {site,id,work,fp,q,gather,state,season,make:t=>R.make(fp,{kind:feed?'use':'harvest',dur:1,el:t},{id})};
}
function from(o,v){
  const p=T.pt({...o.transform,p:[0,0,0]},[v[0]*(o.transform.sx||1),v[1],v[2]*(o.transform.sz||1)]);
  return o.at.map((x,j)=>x+o.scale*p[(j+2)%3]);
}
function forVertices(o,f){
  const p=o.shape.P;
  for(let i=0;i<p.length;i+=3)f(from(o,p.subarray(i,i+3)));
}
function touch(a,b){
  const distance=surface(b);
  let d=Infinity;
  forVertices(a,q=>d=Math.min(d,distance(q)));
  return d;
}
function lower(item,basket){
  const tf=local(basket);let lo=Infinity;
  forVertices(item,p=>lo=Math.min(lo,tf(p)[1]));
  return lo;
}
const sources=new Map(),buildings=new Map(),fixtures=new Map();
function fixed(data,f){
  const {id,site:s,season}=data;
  const key=[id,s.pk,...f.origin,f.yaw].join();
  if(fixtures.has(key))return fixtures.get(key);
  let m=buildings.get(id);
  if(!m){
    m=new G.Mesh();
    const floor=(u,v)=>D.surfZ(id,u,v);
    C.build(m,id,floor,{season,fixtureHeight:floor});
    if(winter&&id==='orchard'){
      // 果兜的双股绳、木撑和篮沿是随季节变化的产物，固定房屋批次里没有。
      for(const site of C.sites(id).filter(a=>a.kind==='fruit')){
        const {u,v}=site;
        C.products(m,id,floor,{site,state:()=>({stage:3}),season,taken:1,work:{origin:route?orchardSeat[site.i]:[u,v+4.15]}});
      }
    }
    buildings.set(id,m);
  }
  const P=[],I=[],part=[];
  const hard=[G.MAT.plank,G.MAT.metal,G.MAT.bark];
  if(id==='farm')hard.push(G.MAT.soil,G.MAT.snow);
  for(let j=0;j<m.p.length;j+=9){
    const tag=m.m[j/3];
    if(tag>>5!==s.pk||!hard.includes(tag&31))continue;
    part.push({j,tag:tag&31,p:m.p.slice(j,j+3).map(n)});
    for(let t=0;t<9;t+=3){
      const v=E.local(f,m.p.slice(j+t,j+t+3));
      P.push(v[1],v[2],v[0]);I.push(I.length);
    }
  }
  assert(part.length>10,'缺失固定件 '+key);
  const result={part,scale:1,at:[0,0,0],transform:T.frame([0,0,0]),shape:{P,I}};
  fixtures.set(key,result);return result;
}
function source(data,index){
  const {site:s,id,gather,work,state,season}=data,key=[id,s.pk,state.crop,index,season].join();
  if(sources.has(key))return sources.get(key);
  const h=(x,y)=>D.surfZ(id,x,y);
  if(gather.feed){
    const [x,y,z]=gather.spots[0];
    return {point:[s.u+x,s.v+y,h(s.u,s.v)+z]};
  }
  const scene=taken=>{
    const m=new G.Mesh();
    C.products(m,id,h,{site:s,state:()=>state,taken,season,work});
    return m.p;
  };
  const full=scene(index),cut=scene(index+1),len=full.length-cut.length;
  assert(len>0,'未摘取 '+key);
  let j=0;
  while(j<cut.length&&cut[j]===full[j])j++;
  j-=j%9;
  const p=full.slice(j,j+len);
  const [x,y,z]=gather.spots[index],point=[s.u+x,s.v+y,h(s.u,s.v)+z],min=[Infinity,Infinity,Infinity],max=min.map(v=>-v);
  for(let k=0;k<p.length;k++){
    min[k%3]=Math.min(min[k%3],p[k]);
    max[k%3]=Math.max(max[k%3],p[k]);
  }
  assert(point.every((q,i)=>q>=min[i]-.001&&q<=max[i]+.001),'采摘点偏离实物 '+key+' '+JSON.stringify({point,min,max}));
  const item={point,min,max,p};sources.set(key,item);
  return item;
}
const few=[.003,.034,.084,.144,.212,.263,.309,.312,.314,.373,.422,.482,.506,.547,.607,.671,.705,.739,.752,.798,.818,.866,.931,.986];
const small=[.001,.073,.174,.311,.312,.399,.5,.566,.67,.749,.797,.87,.931,.99];
for(const sp of species){
 for(const crop of crops){
  const egg=crop==='egg',subject=task(crop,sp);
  const {work,id,gather}=subject;
  assert(gather,'没有选中可摘的 '+crop);
  // 常规大样本也必须保留肉眼看不见的瞬时相交。夹头越过冬藏篮沿、离开羽叶与抽出麦芒时单独加密。
  const narrow=crop==='peach'&&winter?[41,49]:crop==='carrot'?[159,167]:
    ['sheaf','bundle','feed'].includes(crop)?[138,145]:null;
  let pathSamples=species.length>8?small:few;
  if(narrow&&!dense){
    const [a,b]=narrow;
    pathSamples=[...pathSamples,...Array.from({length:b-a+1},(_,i)=>(i+a+.3)/187)].sort((a,b)=>a-b);
  }
  const samples=dense?[...Array.from({length:egg?240:187},(_,i)=>(i+.3)/(egg?240:187)),
    ...(!egg?[]:[0,1].map(j=>.049+.451*(j+.314)))].sort((a,b)=>a-b):
    egg?[.002,.036,...[0,1].flatMap(i=>pathSamples.map(t=>.049+.451*(i+t))),.98,.99]:pathSamples;
  // 雪地小鸡在 .7515～.7525 仅撞到一根秸秆。等间距 187 帧采样会越过这道接缝。
  const times=crop==='bundle'?[...new Set([...samples,...Array.from({length:27},(_,i)=>(1490+i)/2000)])].sort((a,b)=>a-b):
    ['sheaf','feed'].includes(crop)?[...new Set([...samples,.7515,.752,.7525,.753])].sort((a,b)=>a-b):samples;
  const sizes=[],expected=gather.spots.map((_,i)=>source(subject,i));
  for(const t of gather.feed?times.map(t=>1-t).reverse():times){
   const a=subject.make(t),f=a.frame,skin=P.FOLK_BODY.clothPose(f);
   const where={sp,crop,t:n(t)},fail=(tag,extra)=>problem(where,tag,extra);
   ++report.poses;
   const [basket,handle]=a.objects;
   const wood=fixed(subject,f);
   const group=k=>a.objects.filter(o=>o.key===k);
   const name=crop==='sheaf'?'wheat':crop==='bundle'?'strawBunch':
     work.verb==='pick'&&!['carrot','tomato'].includes(crop)?'crop/'+crop:crop;
   const fruit=group(name),[tube]=group('pickingCane'),[pin]=group('pickerPin'),pads=group('pickerPad');
   assert(basket.shape===T.prop('pickingBasket')&&handle.key==='pickerGrip'&&tube&&pin&&pads.length===2);
   const which=egg&&t>=.5?1:0,u=egg?Math.min(1,Math.max(0,(t-.049-.451*which)/.451)):gather.feed?1-t:t;
   const count=which+Number(u>=.312);
   if(gather.feed){
     if(fruit.length!==1||C.taking(id,work,a))fail('青草数量错误',{count:fruit.length});
     if(t>=.858){
       const p=E.world(f,fruit[0].at),[x,y,z]=expected[0].point;
       if(R.near(p,[x,y,z-1.831])>.0001)fail('牧草没有落在槽内',{p,x,y,z});
     }
   }else if(fruit.length!==count||C.taking(id,work,a)!==count)fail('提前或重复取物',{count,qty:fruit.length});
   const joints=[R.near(from(handle,[0,.559,.349]),tube.at),R.near(from(tube,[0,0,1]),pin.at)];
   if(Math.max(...joints)>1e-5)fail('杆柄断开',{joints});
   if(u>=.312&&u<.321&&fruit[which]){
     const pos=E.world(f,fruit[which].at);
     if(R.near(pos,expected[which].point)>1e-5)fail('实物移位',{pos,goal:expected[which].point});
     if(gather.bodies&&!gather.feed){
       const source=expected[which].p;
       let j=0,max=0;
       forVertices(fruit[which],p=>{
         for(const v of E.world(f,p))max=Math.max(max,Math.abs(source[j++]-v));
       });
       report.vertices+=j/3;
       report.maxTransfer=Math.max(report.maxTransfer,max);
       if(max>1e-5||j!==source.length)fail('脱离时的三角面发生了位移',{max,j,expected:source.length});
     }
     ++report.posts;
   }
   for(const [h,o]of [basket,handle].entries()){
     if(t>.137&&t<.861){
       const d=fingers(skin,h,surface(o)).hand;
       if(!a.actualGrips[h]||d>.004)fail(o.key+' 脱手',{d});
       report.maxGrip=Math.max(report.maxGrip,d);++report.contacts;
     }
   }
   for(const o of a.objects){
    const cuts=crossing(skin,o,false,false);
    if(cuts.器柄||cuts.袖)fail(o.key+' 穿掌袖',{cuts});
    const hit=gearCrossing(o,wood);
    if(hit.count)fail(o.key+' 穿工位',{hit,panel:wood.part[hit.where.split('×')[1]]});
    ++report.hardware;
    if(o===basket)continue;
    const seam=gearCrossing(o,basket);
    if(seam.count)fail(o.key+' 穿筐',{seam});
   }
   for(const [i,o]of fruit.entries()){
     const k=o.scale*o.transform.k;
     sizes[i]??=k;
     if(Math.abs(sizes[i]-k)>1e-7)fail('换手缩放产物',{last:sizes[i],now:k});
     const floor=lower(o,basket);
     if(i<which||u>.81){
       if(Math.abs(floor+.097*1.57)>.0001)fail('落点离开筐底',{floor});
       ++report.transfers;
     }
     if(i===which&&u>=.312&&u<=.705){
       for(const pad of pads){
         const d=touch(o,pad);
         report.maxGap=Math.max(report.maxGap,d);++report.held;
         if(!(d<.0005))fail('夹板悬空',{d});
       }
     }
     for(const gear of a.objects){
       if(o===gear||gear===basket)continue;
       const seam=gearCrossing(gear,o);
       if(seam.count)fail(gear.key+' 穿采收物',{seam});
     }
   }
  }
 }
 if(species.length>1)console.log(sp,report.poses,report.problems);
}
assert(report.posts>0&&report.held>0&&report.transfers>0,'未覆盖完整流程');
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'lift.json'),JSON.stringify(report,null,2));}
console.log(JSON.stringify({...report,issues:undefined},null,2));
assert.equal(report.problems,0,'采收动作未通过');
