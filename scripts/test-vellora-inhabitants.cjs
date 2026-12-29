// 港民骨架审查。读取实际绑定数据，检查眼神、手腕和工作物件、挥手节奏和脚底接地。
// 可选第二个参数指向修改前的同版 metro3d.js，用于相同相机与同一时钟的成本对照。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2];
const env=vm.createContext({window:{},console,performance});
const P=require('./load-landscapes.cjs')(env);
const H=2.83/1.155,abs=Math.abs,max=Math.max,min=Math.min;
const legacy=process.argv.includes('--legacy');
const sources=[process.argv.slice(3).find(x=>!x.startsWith('--')),path.join(__dirname,'../renderer/js/metro3d.js')].filter(Boolean);
const reports=[];
for(const file of sources){
 const source=fs.readFileSync(file,'utf8');
 const debug=source.replace('  PP.METRO3D={','  PP.characterTest={inhabitant,citizensById,citizens,gait,outfits,handcraft}; PP.METRO3D={');
 vm.runInContext(debug,env);
 const before=path.resolve(file)!==path.resolve(sources.at(-1));
 const {inhabitant,citizensById,gait,outfits,handcraft}=P.characterTest;
 const ids=['market','bakery','garden','works','pier','civic','courier','neighbour','tourist','cleaner',...citizensById.keys()];
 assert.equal(new Set(ids).size,28);
 const stats={before,names:ids,poses:0,terrain:0,slip:0,carry:0,work:0,attention:0,tools:{},driverLOD:[],bytes:0};
 const ranges=new Map();
 const sample=function(i,t,dist=3,a={},snowy=false){
  const id=ids[i],profile=citizensById.get(id);
  const pk=i<6?7400+i:i<10?[7410,7411,7418,7419][i-6]:7550+i-10;
  const actor={id,pk,style:i,u:0,v:0,z:0,yaw:Math.PI/2,talk:0,working:false,pace:0,step:0,stop:1,ground:()=>0,...a};
  const m=new P.g3.Mesh(),batches=[],player={u:actor.u,v:actor.v+dist,z:0};
  if(i<6&&dist>8.73){
    const site=P.METRO3D.sites[i];Object.assign(actor,{u:site.cx,v:site.cy,z:site.z});
    const [u,v]=site.uv(0,dist);Object.assign(player,{u,v,z:site.z});
  }
  m.capturePet=(tpl,pos,normal,group)=>{
    assert.equal(group,pk*32);
    assert.equal(tpl.I.length/3,tpl.M.length);
    assert(pos!==tpl.P&&normal!==tpl.N);
    batches.push({tpl,pos,normal});return true;
  };
  inhabitant(m,i,actor,{t,player,snowy,season:snowy?'winter':'summer'},profile);
  const body=batches.at(-1),tool=batches.length===2?batches[0]:null;
  const rangesFor=model=>{
    let r=ranges.get(model.tpl);
    if(!r){
      const src=[...outfits.values(),...handcraft.values()].find(x=>x.template===model.tpl);
      r=src.ranges;ranges.set(model.tpl,r);
      stats.bytes+=[...Object.values(model.tpl),model.pos,model.normal].reduce((s,x)=>s+x.byteLength,0);
    }
    return r;
  };
  const part=(key,model=body)=>{
    const def=rangesFor(model)[key];
    if(!def)return null;
    return model.pos.subarray(def.from,def.to);
  };
  const N=batches.reduce((s,b)=>s+b.tpl.I.length/3,0);
  return {part,body,tool,batches,actor,N,ranges:()=>rangesFor(body)};
 };
 const distance=(a,b)=>{
   let d=1e3;
   for(let i=0;i<a.length;i+=3){
     const x=a[i],y=a[i+1],z=a[i+2];
     for(let j=0;j<b.length;j+=3){
       const z2=(z-b[j+2])**2;if(z2>d)continue;
       const w=((x-b[j])**2+(y-b[j+1])**2)*H*H+z2;
       if(w<d)d=w;
     }
   }
   return Math.sqrt(d);
 };
 const high=a=>{let z=-Infinity;for(let i=2;i<a.length;i+=3)z=max(z,a[i]);return z;};
 const bounds=a=>{
   let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(let j=0;j<a.length;j++){const k=j%3;lo[k]=min(lo[k],a[j]);hi[k]=max(hi[k],a[j]);}
   return [lo,hi];
 };
 let wristGap=0;
 for(const [q,d]of [3,9,14,19].entries()){
  const tally={d,tri:0,max:0,vertices:0};
  for(const [i,id]of ids.entries()){
    for(const [mode,a] of Object.entries({
      idle:{},work:{working:true,busy:true},standby:{working:false,busy:true},
      wave:{talk:.91},walk:{step:1,pace:1.159,stop:0},carry:{step:1,pace:1.094,stop:0,carry:true}
    })){
      const p=sample(i,2.783+d,d,a);stats.poses++;
      for(const b of p.batches){
        assert(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite),id+' 非法坐标');
        if(mode==='work')tally.vertices+=b.tpl.P.length/3;
      }
      if(mode==='work'){
        tally.tri+=p.N;tally.max=max(tally.max,p.N);
        if(i>=10){assert(p.tool);stats.work++;}
      }
      if(i>=10){
        if(mode==='standby'&&!before)assert(p.tool,id+' 短暂歇手时工具消失');
        if(mode==='idle')assert(!p.tool,id+' 无货时凭空工作');
        if(mode==='carry'){assert(p.tool);stats.carry++;}
      }
      for(let j=0;j<2;j++){
        const boot=bounds(p.part('boot'+j))[0][2]-p.actor.z;
        assert(boot>-.003,id+' 靴底穿地 '+boot);
        if(!q)wristGap=max(wristGap,distance(p.part('hand'+j),p.part('lower'+j)));
      }
    }
    const stride=1.112,profile=citizensById.get(id);
    const factor=P.METRO3D.appearance(id)?.[6]||1;
    const walker={u:0,v:0,z:0,yaw:Math.PI/2,step:1,pace:stride,ground:()=>0,pk:7550};
    let prev;
    for(let j=0;j<360;j++){
      const t=j/120;
      walker.v=t*stride;
      const f=gait(i,t,walker,factor,profile).feet;
      if(prev)for(let k=0;k<2;k++)if(abs(f[k].pitch)<1e-5&&abs(prev.feet[k].pitch)<1e-5){
        const v=walker.v+factor*f[k].v,old=prev.v+factor*prev.feet[k].v;
        stats.slip=max(stats.slip,abs(v-old));stats.terrain++;
      }
      prev={feet:f,v:walker.v};
    }
  }
  stats.driverLOD.push(tally);
 }
 stats.wristGap=wristGap;
 if(!before){assert(stats.terrain>1e4&&stats.slip<1e-9);assert(wristGap<.133,'手腕断开 '+wristGap);}
 for(let i=0;i<6;i++){
   sample(i,44,8);let phases=0,prev=false;
   for(let j=0;j<=120;j++){
     const r=sample(i,44+j*.125,3),now=high(r.part('hand0'))>5.691*P.METRO3D.appearance(ids[i])[6];
     if(now&&!prev)phases++;
     prev=now;
   }
   if(!before)assert.equal(phases,1,ids[i]+' 柜台过度招手');
   stats.attention+=phases;
 }
 for(let i=10;i<28;i++){
   const id=ids[i],hasTool=['cook','boatwright','builder','potter','ringer'].includes(id);
   let hit=1e3,highPoint=0,stroke=0,palmGap=0;
   for(let j=0;j<40;j++){
     const t=j*.09+2.169;
     const {tool,part}=sample(i,t,3.842,{working:true});
     const item=part('item',tool),accent=part('accent',tool);
     const A=part('hand0'),B=part('hand1');
     const held=min(distance(A,item),distance(B,item));
     palmGap=max(palmGap,held);
     if(!hasTool)continue;
     const gap=distance(item,accent);
     if(gap<.138)stroke++;
     hit=min(hit,gap);highPoint=max(highPoint,gap);
   }
   stats.tools[id]={palmGap,...(hasTool?{hit,highPoint,stroke}:{})};
   if(!before){
     assert(palmGap<.139,id+' 手边无接触 '+palmGap);
     if(hasTool)assert(hit<.091,id+' 工具始终远离工件 '+hit);
     if(['ringer','boatwright'].includes(id))assert(stroke&&stroke<22&&highPoint>.33,id+' 敲击未能离开工件');
   }
 }
 const crew=Array.from({length:28},(_,i)=>({i,d:i<=7?3.771:i<11?8:i<14?14:19}));
 const rates=[];
 for(let frame=0;frame<168;frame++){
   const a=performance.now();
   for(const {i,d}of crew)sample(i,130+frame/60,d,{working:i>=10});
   const ms=performance.now()-a;
   if(frame>=48)rates.push(ms);
 }
 rates.sort((a,b)=>a-b);stats.ms={p50:rates[60],p95:rates[114]};
 if(!before){
   const slots=outfits.size;
   const winter={changed:0,inside:0,max:0,slots,budget:[]};
   // 旧上限将衣身、端盘、扫帚、工具和摆动的发辫放在一个数字里。先从实际批次取这几样的面数。
   function cost(model,id,season){
     const {body,tool,N}=model,{I}=body.tpl,parts=model.ranges();
     const count=r=>{
       if(!r)return 0;
       let n=0;
       for(let j=0;j<I.length;j+=3){
         const a=I[j]*3;
         if(a<r.from||a>=r.to)continue;
         assert(I[j+1]*3>=r.from&&I[j+1]*3<r.to&&I[j+2]*3>=r.from&&I[j+2]*3<r.to);
         n++;
       }
       return n;
     };
     const plaits=count(parts.plaits),detail=count(parts.detail),item=tool?.tpl.M.length||0,base=N-plaits-detail-item;
     const row={id,season,N,base,plaits,detail,item};winter.budget.push(row);
     if(!legacy)assert(N<6800&&base<6200&&plaits<1000&&detail<660&&item<660,id+' 近景预算 '+JSON.stringify(row));
   }
   for(const [i,id] of ids.entries()){
     const t=59.17,d=3.03,work={working:i>=10,busy:i>=10};
     assert(P.METRO3D.appearance(id),id+' 缺人物比例');
     const summer=sample(i,t,d,work);
     cost(summer,id,'summer');
     const snow=sample(i,t,d,work,true);
     cost(snow,id,'winter');
     const outside=i>=6&&![23,24,25,27].includes(i);
     if(outside){
       assert.notEqual(snow.body.tpl,summer.body.tpl,id+' 没有冬装');
       const coat=[...outfits.values()].find(x=>x.template===snow.body.tpl);
       assert(coat?.cold&&snow.N>=summer.N-96,id+' 冬装缺少围巾');winter.changed++;
       assert.equal(snow.body.tpl,sample(i,t+.1,d,work,true).body.tpl,id+' 同季重复制作');
       const again=sample(i,t,d,work);
       assert.equal(again.N,summer.N);assert.deepEqual(again.body.tpl.I,summer.body.tpl.I);
     }else{
       assert.equal(snow.body.tpl,summer.body.tpl,id+' 室内误换装');winter.inside++;
     }
     assert(snow.body.pos.every(Number.isFinite)&&(!legacy||snow.N<=6200),id+' 冬装过重');
     assert.equal(outfits.size,slots,id+' 换季增加缓存槽位');
     winter.max=max(winter.max,snow.N);
   }
   stats.winter=winter;
 }
 // 实际商街路径有进出转角的加减速和侧让。把支撑脚还原到世界坐标，再逐帧量漂移。
 {
   const sole=new Map(),slip=[],open=[],returns=[];
   const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
   for(let j=0;j<3600;j++){
      const t=j/30;
      for(const p of P.METRO3D.people(t,10,null)){
        const i=p.style,rate=i===6?.932:i===7?.723:.804;
        const scale=P.characterTest.citizens[i][6];
        const f=gait(i,t,p,scale,null,true).feet;
        const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
        for(let k=0;k<2;k++){
          const q=f[k],pos=[p.u+scale*(s*q.x+c*q.v),p.v+scale*(s*q.v-c*q.x)];
          const key=2*p.pk+k,prev=sole.get(key),phase=(t*rate+i*.147+k*.5)%1;
          if(prev&&p.step>.08&&prev.step>.08){
             if(phase>=.424&&prev.phase>=.424){
               slip.push(d(prev.pos,pos));
               if(p.step>.995&&prev.step>.995)open.push(d(prev.pos,pos));
             }
             if(phase<prev.phase)returns.push(d(prev.pos,pos));
          }
          sole.set(key,{pos,phase,step:p.step});
        }
      }
   }
   function summary(a){
     a.sort((x,y)=>x-y);
     return {n:a.length,mean:a.reduce((x,y)=>x+y,0)/a.length,median:a[a.length>>1],
       p95:a[Math.floor(a.length*.95)],p99:a[Math.floor(a.length*.99)],max:a.at(-1)};
   }
   stats.routes={support:summary(slip),open:summary(open),liftOff:summary(returns)};
   if(!before){
     assert(slip.length>1e4&&stats.routes.support.mean<.004&&stats.routes.support.p95<.02,'转角脚掌滑动');
     assert(stats.routes.open.p95<.006&&stats.routes.liftOff.mean<.019,'街道步态漂移');
   }
 }
 reports.push(stats);
 console.log(JSON.stringify(stats));
}
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'rig.json'),JSON.stringify(reports,null,2));}
