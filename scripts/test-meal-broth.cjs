// node scripts/test-meal-broth.cjs OUT [物种，默认 monkey,hippo,chick] [每秒采样，默认 72]
// 只重放餐桌这段。量真实网格，不引用 tableware3d 中碗容和水位的计算函数。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,pet,make,pair}=require('./inspect-traveler.cjs')();
const {local}=require('./contact-surface.cjs'),{gearCrossing}=require('./vessel-crossings.cjs');
const [out,requested='monkey,hippo,chick',rate='72']=process.argv.slice(2).filter(a=>!a.startsWith('--'));
assert(out&&+rate>=12&&+rate<=240);fs.mkdirSync(out,{recursive:true});
const subjects=requested==='all'?Object.keys(P.SPECIES):requested.split(',');
const meals=['carrotsoup','cornsoup','peasoup','fishsoup','glowstew'];
const trials={species:subjects.length,rate:+rate,errors:0,poses:0,paired:0,checks:{},runs:[]};
const label=(sp,dish,half,t)=>sp+'/'+dish+'/'+(half?'半':'整')+'/'+t.toFixed(4);
function check(name,value,ok,pose){
  const r=trials.checks[name]??={n:0,min:Infinity,max:-Infinity,bad:0};
  r.n++;if(value<r.min){r.min=value;r.low=pose;}if(value>r.max){r.max=value;r.high=pose;}
  if(!ok||!Number.isFinite(value)){r.bad++;r.first??=pose;trials.errors++;}
}
function point(o,i){
  const {at:a,transform:{r,k,sx=1,sz=1},scale,shape:{P:v}}=o;
  const x=v[3*i]*sx,y=v[3*i+1],z=v[3*i+2]*sz,S=k*scale;
  return [a[0]+S*(r[2]*x+r[5]*y+r[8]*z),a[1]+S*(r[0]*x+r[3]*y+r[6]*z),a[2]+S*(r[1]*x+r[4]*y+r[7]*z)];
}
const radius=a=>Math.hypot(a[0],a[2]);
function measureBowl(obj){
  const rows=[];
  // 从釉底向上，一圈四十个顶点，直到第一次向下翻边。
  let n=obj.shape.P.length/3-1,start=n-1;
  const unpack=i=>Array.from(obj.shape.P.slice(i*3,3*i+3));
  const bottom=unpack(n);assert(Math.abs(radius(bottom))<.000001);
  rows.push([bottom[1],0]);
  for(let j=start;j>0;j-=40){
    const a=unpack(j);if(a[1]<rows.at(-1)[0])break;
    const r=radius(a);
    for(let k=0;k<40;k++){
      const b=unpack(j-k);
      assert(Math.abs(b[1]-a[1])<1e-6&&Math.abs(radius(b)-r)<1e-6,'釉面断口');
    }
    rows.push([a[1],r]);
  }
  const depth=rows.at(-1)[0]-rows[0][0];
  assert(depth>.36,'碗底和碗沿高度不足');
  const reach=y=>{
    let i=1;
    while(i<rows.length&&rows[i][0]<y)i++;
    if(i===rows.length||y<rows[0][0])return 0;
    const [from,r]=rows[i-1],[to,s]=rows[i];
    return r+(s-r)*(y-from)/(to-from);
  };
  // 求 1,400 片水平切面的面积和。每片用正四十边形的实际面积，不把内壁当圆盘。
  const volume=y=>{
    const run=(y-rows[0][0])/1400;let sum=0;
    for(let i=0;i<1400;i++)sum+=reach(rows[0][0]+run*(i+.5))**2;
    return sum*20*Math.sin(2*Math.PI/40)*run;
  };
  return {rows,reach,volume};
}
let profile;
const herbs=new WeakMap();
function garnishes(obj){
  let shape=herbs.get(obj.shape);
  if(!shape){
    const order=obj.shape.I,start=order.findIndex(x=>x>=241);
    assert(start>0&&start%3===0,'找不到与液面分开的香草与乳线');
    shape={P:obj.shape.P,I:order.slice(start)};
    herbs.set(obj.shape,shape);
  }
  return {...obj,shape};
}
for(const sp of subjects)for(const [slot,dish] of meals.entries()){
  // 所有体型都测取食。汤的五种做法共用同一把勺和碗，逐帧的长轨迹只跑其中一份。
  if(sp!==subjects[0]&&slot&&process.argv.includes('--quick'))continue;
  const p=pet(sp),key='d_'+dish;
  const load={sp,dish,servings:[]};trials.runs.push(load);
  let handover=null;
  for(const half of [false,true]){
    const s={half,contacts:0,dip:0,leaving:false};load.servings.push(s);
    const times=new Set([0,.312,.33,.341,.352,.357,.392,.528,.671,.872,.891,1.231,1.457]);
    if(!slot||!process.argv.includes('--quick'))for(let i=Math.ceil(.279*rate);i<.535*rate;i++)times.add(i/rate);
    let previous=Infinity;
    for(const t of [...times].sort((a,b)=>a-b)){
      const name=label(sp,dish,half,t);
      const h={kind:'dine',meal:true,pickled:false,dish:key,half,state:'bite',time:t,t:t+2,contact:t>=.891,
        seat:true,at:[36.32,24,0],pr:{id:143},chair:[37.4,24,1.824],yaw:0,face:0,pitch:-.2632};
      const actor=make({p,q:{u:36.32,v:24,z:0,lv:1},yaw:0,pitch:h.pitch,hearth:h},{t:t+2.64,dt:1/+rate});
      const find=k=>actor.objects.find(o=>o.key===k);
      const bowl=find('bowl'),spoon=find('spoon'),soup=find('serve'+dish+(half?1:2)),food=find('taste'+dish);
      assert(spoon&&bowl,'缺主要器具 '+name);
      const at=local(bowl);
      if(!profile){profile=measureBowl(bowl);trials.profile=profile.rows;}
      trials.poses++;
      if(t===.341||t===.872){pair(actor);trials.paired++;}
      const cross=gearCrossing(spoon,bowl).count;check('餐具交面三角对',cross,!cross,name);
      const grip=Math.max(...actor.contact);check('实际掌心到握点',grip,grip<.004,name);
      const level=soup?at(soup.at)[1]:profile.rows[0][0];
      if(t<.528)assert(soup,'盛汤提前消失 '+name);
      if(!t)s.height=level;
      if((!half&&t===1.457)||(half&&!t)){
        const shape=Array.from({length:soup.shape.P.length/3},(_,i)=>at(point(soup,i)));
        if(!half)handover=shape;
        else{
          assert.equal(shape.length,handover.length,'换勺时汤面顶点数量不同');
          let slip=0;
          for(let i=0;i<shape.length;i++)for(let j=0;j<3;j++)slip=Math.max(slip,Math.abs(handover[i][j]-shape[i][j]));
          check('两勺间交接顶点漂移',slip,slip<1e-6,name);
        }
      }
      const v=soup?profile.volume(level):0;
      if(!t)s.volume=v;
      if(previous!==Infinity)check('向下舀时逆增',v-previous,v<=previous+1e-6,name);
      previous=v;
      if(soup){
        // 汤可以没过勺口，但叶梗和菜块不能从勺背穿入。
        const stuck=gearCrossing(spoon,garnishes(soup)).count;
        check('汤料与钢勺交面三角对',stuck,!stuck,name);
        const clash=gearCrossing(garnishes(soup),bowl);
        check('汤料与内壁交面三角对',clash.count,!clash.count,name);
        if(clash.count||stuck)(trials.trouble||=[]).push({name,where:clash.where,stuck,level});
        let tilt=0,margin=0;
        // 外圈有薄弯月面。检查第一圈等高面、最外圈半径，按实际偏心量算。
        for(let j=0;j<40;j++){
          const r=radius(at(point(soup,201+j)));margin=Math.max(margin,Math.abs(r-profile.reach(level)));
          tilt=Math.max(tilt,Math.abs(point(soup,1+j)[2]-soup.at[2]));
        }
        check('汤与釉边的径向差',margin,margin<.000006,name);
        check('汤心与汤面高度差',tilt,tilt<.00001,name);
        const zone=profile.rows.at(-1)[0]-level;check('留沿',zone,zone>.078,name);
        // 勺腹内圈最后一个点是钢面最低处。先进入汤中，才能开始把食物舀起。
        const bottom=at(point(spoon,193));
        if(bottom[1]<level&&radius(bottom)<profile.reach(level)){
          s.contacts++;s.dip=Math.max(s.dip,level-bottom[1]);s.wetAt??=t;
        }
      }
      if(food){
        s.tasteAt??=t;
        const wet=s.contacts>0;
        check('舀起以前入汤',Number(wet),wet,name);
      }
      if(t===.671)assert(food&&!s.leaving,'勺内无汤 '+name);
      if(t>.891){assert(!food,'入口后勺中仍有汤 '+name);s.leaving=true;}
      if(t===1.457)s.left=v;
    }
    check('勺内面浸入深度',s.dip,s.dip>.009,label(sp,dish,half,.341));
  }
  const [first,next]=load.servings;
  const part=next.volume/first.volume;
  check('半份实测比值',part,Math.abs(part-.5)<.00001,sp+'/'+dish);
  assert(Math.abs(first.left-next.volume)<1e-6&&next.left===0,'份量交接不连续');
}
fs.writeFileSync(path.join(out,'broth.json'),JSON.stringify(trials,null,2));
console.log({...trials,runs:trials.runs.length});
assert.equal(trials.errors,0);
