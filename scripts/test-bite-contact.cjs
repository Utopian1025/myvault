// node scripts/test-bite-contact.cjs OUT [cat,marmot] [onigiri,milkbread,grilledfish,berrycake,flowerjelly] [Hz] [--survey]
// 菜谱实体跟着同一餐叉或匙口进嘴。查底部与盘、两齿与食物、接近嘴唇时的真实边界，不拿物体中心代替接触点。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,pet,make}=require('./inspect-traveler.cjs')();
const {gearCrossing}=require('./vessel-crossings.cjs');
const {surface,local}=require('./contact-surface.cjs');
const [out,species='cat,marmot',menu='onigiri,milkbread,grilledfish,berrycake,flowerjelly',hz='0']=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const ids=species==='all'?Object.keys(P.SPECIES):species.split(','),dishes=menu.split(',');
assert(out&&+hz>=0&&+hz<=240);fs.mkdirSync(out,{recursive:true});
const stats={ids,dishes,frames:0,tests:{},issues:0,first:[],worst:{}};
const ticks=new Set([0,.296,.312,.328,.339,.35,.357,.37,.388,.406,.489,.658,.799,.816,.841,.853,.861,.869,.874,.879,.885,.89,.891,.912,1.41]);
for(let i=0;i<+hz*.92;i++)ticks.add(i/hz);
function check(key,label,good,value,detail){
  assert(Number.isFinite(value));
  const r=stats.tests[key]||={n:0,issues:0,min:Infinity,max:-Infinity};
  r.n++;r.min=Math.min(r.min,value);r.max=Math.max(r.max,value);
  if(value===r.max)stats.worst[key]={label,value,...detail};
  if(good)return;
  r.issues++;stats.issues++;
  if(stats.first.length<45)stats.first.push({key,label,value,...detail});
}
function points(item){
  const {at,scale,shape:{P},transform:{r,k}}=item,x=scale*k,list=[];
  for(let j=0;j<P.length;j+=3)list.push([
    at[0]+x*(P[j]*r[2]+P[j+1]*r[5]+P[j+2]*r[8]),
    at[1]+x*(P[j]*r[0]+P[j+1]*r[3]+P[j+2]*r[6]),
    at[2]+x*(P[j]*r[1]+P[j+1]*r[4]+P[j+2]*r[7])
  ]);
  return list;
}
function nearest(list,to,threshold=.0005){
  const distance=surface(to);
  let d=Infinity;
  for(const p of list){
    d=Math.min(d,distance(p));
    if(d<threshold)break;
  }
  return d;
}
function preserve(dish,label,base,taken){
  if(taken===base)return;
  // 咽下时任一有长度的网格边都不能被拉开，也不能塌成同一条针。
  const {P:old,I}=base,{P}=taken;
  assert.equal(old.length,P.length);
  let small=Infinity,large=0;
  for(let j=0;j<I.length;j++){
    const a=I[j]*3,b=I[j%3===2?j-2:j+1]*3;
    const x=old[a]-old[b],y=old[a+1]-old[b+1],z=old[a+2]-old[b+2];
    const d=x*x+y*y+z*z;
    if(d<1e-10)continue;
    const u=P[a]-P[b],v=P[a+1]-P[b+1],w=P[a+2]-P[b+2];
    const ratio=(u*u+v*v+w*w)/d;
    small=Math.min(small,ratio);large=Math.max(large,ratio);
    stats.edges=(stats.edges||0)+1;
  }
  check(dish+'/留形',label,small>.049**2,Math.sqrt(small));
  check(dish+'/不扯裂',label,large<1.005**2,Math.sqrt(large));
}
for(const id of ids)for(const dish of dishes)for(const half of [false,true]){
  let base;
  const p=pet(id),fork=['onigiri','milkbread'].includes(dish);
  for(const t of [...ticks].sort((x,y)=>x-y)){
    const h={kind:'dine',meal:true,dish:'d_'+dish,half,state:'bite',time:t,t:t+2,yaw:.714,pitch:-.353,contact:t>=.891};
    const a=make({p,yaw:h.yaw,pitch:h.pitch,hearth:h},{t:t+2.64,dt:1/48}),f=a.frame;
    const plate=a.objects[0],tool=a.objects.find(o=>o.key===(fork?'fork':'spoon'));
    const pieces=a.objects.filter(o=>o.key==='piece'+dish);
    const label=id+'/'+dish+'/'+(half?'半':'整')+'/'+t.toFixed(5);
    stats.frames++;
    assert.equal(pieces.length,(half?1:2)-(h.contact?1:0),label+' 盘中份数有偏差');
    if(h.contact)continue;
    assert(tool&&plate);
    const portion=pieces.at(-1),verts=points(portion);
    base||=portion.shape;
    preserve(dish,label,base,portion.shape);
    const size=f.rig.style.scale;
    const dLip=surface(portion,null,16)(f.mouth)/size;
    const onFork=gearCrossing(portion,tool).count;
    // 最低点在实物碗盘范围内；叉、匙接过后才允许离开盘心。整体升到嘴边时检测真实唇位。
    const lower=local(plate);
    const up=verts.map(v=>lower(v)[1]),low=Math.min(...up);
    let under=1;
    if(t<.451){
      under=nearest(verts.filter((_,i)=>up[i]<low+.019),plate)/size;
      const slices=gearCrossing(portion,plate).count;
      check(dish+'/份与盘交面',label,!slices,slices,{low});
      if(t<.31)check(dish+'/盘上落脚',label,under<.014,under,{low});
    }
    const hold=onFork?0:nearest(verts,tool)/size;
    const free=Math.min(under,hold,dLip);
    check(dish+'/交接空隙',label,free<.028,free,{hold,under,dLip,onFork});
    if(t>=.41&&t<=.77){
      if(fork)check(dish+'/叉齿入点心',label,onFork>0,onFork);
      else check(dish+'/匙托',label,hold<.019,hold);
    }
    if(t>=.881)check(dish+'/入口',label,dLip<.078,dLip,{hold});
  }
}
fs.writeFileSync(path.join(out,'bites.json'),JSON.stringify(stats,null,2)+'\n');
console.log(JSON.stringify({frames:stats.frames,issues:stats.issues,groups:Object.entries(stats.tests).filter(x=>x[1].issues).map(([k,v])=>[k,v.issues,v.max]),first:stats.first.slice(0,3)}));
if(!process.argv.includes('--survey'))assert.equal(stats.issues,0,'实物交接仍有空隙');
