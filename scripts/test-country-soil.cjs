// node scripts/test-country-soil.cjs [--dense]
// 用正式握持和骨骼求解重放翻土、送草与铺料。持铲手不应穿袖，刃要切入土堆，过门槛后草才能落到窝内。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict'),R=require('./inspect-traveler.cjs')(),P=require('./load-landscapes.cjs')(R.ctx);
const {overlap,propBatches}=require('./surface-contact.cjs'),C=P.COUNTRY3D,E=P.EQUIPMENT,T=R.T;
const all=process.argv.includes('--dense');
const actors=all?Object.keys(P.SPECIES):['cat','chick','frog','penguin','shark','tiger','brownbear'];
const pts={
  7117:['garden',8.77,31.87,.75,-Math.PI/2,-.583],
  7130:['pasture',29.042993,40.980428,.75,-1.22522,-.562],
  7110:['garden',13.7,24.94,.75,1.50179,.05332],
  7113:['garden',19.9,25.06,.75,-1.41725,-.671],
  7120:['orchard',20.7,29.75,.75,-Math.PI/2,.17],
  7140:['coffee',13.2,34.8,1,-Math.PI/2,-.377]
};
const duration={mixLitter:1.85,mixGrounds:1.85,worm:2,compost:4,spreadGrounds:1.65,lineNest:1.48,layStraw:1.44,layHusk:1.44,sow:1.44};
function work(pk,verb,t,sp,dx=0,dy=0,turn=0,crop='wheat'){
  const [id,u,v,z,yaw,pitch]=pts[pk],site=C.sites(id).find(s=>s.pk===pk);
  const q={u:u+dx,v:v+dy,z,lv:1},dur=duration[verb];
  const angle=(pk===7117?Math.atan2(site.v-q.v,site.u-q.u):yaw)+turn;
  const fp={q,p:R.pet(sp),yaw:angle,pitch,work:{k:'country',id,pk,site,verb,record:{},placeYaw:angle}};
  if(verb==='sow')fp.work.seedBed=C.seedBed(site,crop,Math.sign(v-site.v));
  const a=R.make(fp,{kind:verb==='sow'?'sow':'use',dur,el:t*dur},{id}),f=a.frame,axis=P.DEST.surfZ(id,site.u,site.v);
  const abs=(o,v=[0,0,0])=>{
    const p=T.pt({...o.transform,p:[0,0,0]},v);
    return E.world(f,o.at.map((x,j)=>x+p[(j+2)%3]*o.scale));
  };
  const g=C.fieldContact(site),aim=[g.u,g.v,axis+g.z];
  return {a,f,site,abs,aim,axis};
}

function heapHeight(heap){
 const site=C.sites('garden').find(s=>s.kind==='compost'),m=new P.g3.Mesh();
 const g=C.fieldContact(site),x=g.u,y=g.v;
 C.products(m,'garden',()=>0,{site,state:()=>({heap})});
 let top=-1;
 const p=m.p;
 for(let j=0;j<p.length;j+=9){
  if(m.m[j/3]%32!==P.g3.MAT.soil)continue;
  const a=p[j+3]-p[j],b=p[j+4]-p[j+1],c=p[j+6]-p[j],d=p[j+7]-p[j+1];
  const det=a*d-b*c,u=((x-p[j])*d-(y-p[j+1])*c)/det,v=((y-p[j+1])*a-(x-p[j])*b)/det;
  if(u>=0&&v>=0&&u+v<=1)top=Math.max(top,p[j+2]*(1-u-v)+u*p[j+5]+v*p[j+8]);
 }
 return top;
}

function apparatus(pk){
 const [id]=pts[pk],m=new P.g3.Mesh(),site=C.sites(id).find(q=>q.pk==pk),D=P.DEST;
 C.build(m,id,(x,y)=>D.surfZ(id,x,y),{season:'summer',phase:'day',site});
 const p=[];for(let j=0;j<m.w.length;j++)if(Math.floor(m.m[j]/32)===site.pk)p.push(...m.p.slice(3*j,3*j+3));
 return {p,t:{I:Array.from({length:p.length/3},(_,i)=>i)}};
}

const fixtures={7117:apparatus(7117)};
assert(fixtures[7117].p.length>900);
const heights=Object.fromEntries(['leaves','earth','grounds','straw','humus'].map(n=>[n,heapHeight(n)]));
const stat={species:actors.length,frames:0,grips:0,paired:0,real:0,tool:0,seated:0,lower:1,upper:0,gap:0,rim:1,track:{}};
const bad=[];
// 捡完蛋垫草。落在窝心的最后一把草，收手后应与静置中的垫层逐点相同。
{
  const site=C.sites('pasture').find(s=>s.kind==='nest');
  const layer=(progress,bedded=false)=>{
    const m=new P.g3.Mesh(),o={site,state:()=>({stage:0,bedded}),progress};
    if(progress>=0)o.work={pk:site.pk,verb:'lineNest'};
    C[progress>=0?'dyn':'products'](m,'pasture',()=>0,o);
    const a=[];
    for(let i=0;i<m.m.length;i++)if(Math.floor(m.m[i]/32)===site.pk)a.push(...m.p.slice(3*i,3*i+3));
    return a;
  };
  const before=layer(-1),early=layer(.546),mid=layer(.66),bed=layer(-1,true);
  assert(!before.length&&!layer(.531).length&&early.length&&early.length<mid.length&&mid.length<bed.length);
  assert.deepEqual(layer(.81),bed);
  let middle=0;
  for(let i=0;i<bed.length;i+=3){
    if(Math.hypot(bed[i]-site.u,bed[i+1]-site.v-.116)<.205){
      assert(bed[i+2]>=1.6&&bed[i+2]<1.91);middle++;
    }
  }
  assert(middle>180,'窝心没垫上草');
  stat.bedding={tri:bed.length/9,middle};
}
stat.seeds=0;stat.catch=0;
for(const pk of [7110,7113])for(const [crop,count]of [['corn',6],['wheat',18],['carrot',8]]){
  const site=C.sites('garden').find(s=>s.pk===pk),spots=C.seedBed(site,crop,Math.sign(pts[pk][2]-site.v));
  assert.equal(spots.length,count);
  // 每一粒刚碰到土的时刻，上一粒已经落下，首粒的坐标应落在同一株幼苗脚下。
  for(const [i,p]of spots.entries()){
    const u=.61+.296*i/(count-1)-1e-6;
    const {a,axis,abs}=work(pk,'sow',u,'cat',0,0,0,crop);
    assert.equal(a.objects[1].key,'grain');
    const gap=R.near(abs(a.objects[1]),[site.u+p[0],site.v+p[1],axis+p[2]]);
    assert(gap<.0001,pk+' '+crop+' 种子落偏 '+gap);
    stat.seeds++;
  }
}
function arm(batch,side){
  const t=batch.t,I=[];
  for(let i=0;i<t.I.length;i+=3){
    const name=t.slots[t.muscle[t.I[i]]];
    if(!/^(sleeve|finger|thumb|paw)/.test(name)||!name.includes(side))continue;
    I.push(t.I[i],t.I[i+1],t.I[i+2]);
  }
  assert(I.length);
  return {t:{...t,I},p:batch.p};
}
function check(pk,verb,t,sp,stance=[],pair=false){
  const {a,f,site,abs,aim,axis}=work(pk,verb,t,sp,...stance),item=a.objects[0];
  const d=pair?R.pair(a):R.draw(a,false,false),batches=propBatches(a,d);
  const err=(cause,details)=>bad.push({pk,verb,t,sp,stance,cause,details});
  stat.frames++;if(pair)stat.paired++;
  stat.track[verb]=(stat.track[verb]||0)+1;
  if(!item){
    if(verb!=='lineNest'||t<.792||a.lines.length)err('动作少件或松手后有多余连杆');
    return;
  }
  const contacts=overlap(d.cloth,batches);
  for(const [i,hits]of contacts.entries()){
    const wrong=Object.keys(hits).filter(k=>!/^(finger|paw|thumb)/.test(k));
    if(wrong.length)err('身体或袖口穿插',[a.objects[i].key,wrong]);
  }
  const touch=(side,thumb)=>{
    const area=contacts[0];
    if(!Object.keys(area).some(k=>k.includes(side))||thumb&&!area['thumb'+side])err('握持未接触 '+side,area);
    stat.real++;
  };
  if(pk===7117){
    assert.equal(item.key,'gardenSpade');
    const block=overlap(fixtures[7117],batches)[0];
    if(Object.keys(block).length)err('铲碰到箱板或篓口',block);
    if(t>=.136&&t<=.854)for(const i of [0,1]){
      const grip=abs(item,[-8.8*item.transform.sx,(2*i-1)*.884,0]);
      const gap=R.near(E.local(f,grip),f.fore[i]);
      stat.gap=Math.max(stat.gap,gap);stat.grips++;
      if(gap>.00001)err('横把偏位',gap);
      touch(i?'R':'L',true);
    }
    const hit=verb==='worm'?.308:.236;
    if(t===hit||t===.579&&!['worm','spreadGrounds'].includes(verb)){
      const p=abs(item),offset=Math.hypot(p[0]-aim[0],p[1]-aim[1]);
      if(offset>.001)err('没有对准土堆',offset);
      for(const top of Object.values(heights)){
        const depth=axis+top-p[2];
        stat.lower=Math.min(stat.lower,depth);stat.upper=Math.max(stat.upper,depth);
        if(depth<.02||depth>.262)err('铲刃入土深度',depth);
      }
      stat.tool++;
    }
    if((verb==='worm'&&t>=.654)||(verb==='spreadGrounds'&&t>=.688)){
      const free=batches.filter((b,j)=>{
        const o=a.objects[j];
        return o.key==='worm'||o.key==='soil'&&o.transform.k>.226&&o.transform.k<.321;
      });
      for(const src of [fixtures[7117],batches[0]])for(const collisions of overlap(src,free)){
        if(Object.keys(collisions).length)err('落篓时穿过铲面或碰到箱板',collisions);
      }
      stat.catch+=free.length;
    }
    if(verb==='worm'&&Math.abs(t-.783)<.0001){
      const o=a.objects.find(q=>q.key==='worm');
      assert(o,'未接住蚯蚓');
      const pot=C.earthBasket,p=abs(o),gap=R.near(p,[site.u+pot[0],site.v+pot[1],axis+pot[2]+.2]);
      if(gap>.001)err('蚯蚓落偏',gap);
      stat.seated++;
    }
  }else if(pk===7130){
    assert.equal(item.key,'looseStraw');
    const folds=overlap(arm(d.cloth,'L'),[arm(d.cloth,'R')])[0];
    if(Object.keys(folds).length)err('送草时手臂交叠',folds);
    stat.sleeves=(stat.sleeves||0)+1;
    if(t>=.147&&t<=.331){touch('L',false);touch('R',false);}
    for(const {p}of batches)for(let i=0;i<p.length;i+=3){
      const dv=p[i+1]-site.v;if(dv<.533||dv>.841)continue;
      const margin=Math.min(.747-Math.abs(p[i]-site.u),p[i+2]-axis-1.533,axis+4.146-p[i+2]);
      stat.rim=Math.min(stat.rim,margin);
      if(margin<0){err('草束碰到门槛或门框',margin);break;}
    }
    if(t===.604){
      if(R.near(abs(item),aim)>.0001)err('草束没有落窝');
      stat.seated++;
    }
  }else{
    const mat=verb==='sow'?'grain':verb==='layStraw'?'stubble':'husk',name=mat==='grain'?'seedSack':mat==='husk'?'huskSack':'strawSack';
    assert.equal(item.key,name);
    touch('L',true);
    if(t===.35)touch('R',false);
    if(t===.543){
      const scatter=a.objects.filter(o=>o.key===mat);
      assert.equal(scatter.length,mat==='grain'?18:15);
      stat.seated++;
    }
  }
}
const tracks=[
  [7117,'worm',[0,.073,.308,.475,.583,.714,.783,.908,1]],
  [7117,'mixLitter',[.145,.236,.377,.484,.579,.718,.851]],
  [7117,'mixGrounds',[.236,.579]],
  [7117,'compost',[.236,.579]],
  [7117,'spreadGrounds',[.236,.523,.689,.773]],
  [7130,'lineNest',[0,.071,.149,.218,.274,.33,.357,.395,.427,.51,.57,.604,.731,.816,.923]],
  [7110,'layStraw',[0,.136,.35,.543,.763,.905,1]],
  [7113,'layHusk',[.071,.137,.35,.543,.879]],
  [7120,'layStraw',[.35,.543,.822]],
  [7140,'layHusk',[.35,.543,.822]],
  [7110,'sow',[0,.136,.35,.543,.763,.905,1]]
];
for(const sp of actors){
  for(const [pk,verb,times]of tracks)for(const [j,t]of times.entries())
    check(pk,verb,t,sp,[],j===Math.floor(times.length/2));
  // 站在准许区域的角上且略微偏头，不能牵动铲尖。动手中途看向篓口也复验。
  if(['penguin','cat','chick','frog','tiger','brownbear'].includes(sp)){
    for(const stance of [[.19,-.151,-.17],[-.19,.151,.17],[.19,.151,.17],[-.19,-.151,-.17],[0,0,.27],[0,0,-.27]])
      for(const t of [.308,.576,.712])check(7117,'worm',t,sp,stance);
  }
}
console.log(JSON.stringify({heights,stat,bad:bad.length,first:bad.slice(0,16)}));
assert.equal(bad.length,0);
assert(stat.tool&&stat.rim<1&&stat.grips&&stat.seated===7*actors.length);
