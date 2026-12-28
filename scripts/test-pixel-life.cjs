// B9 桌面角色连续动作检查。纯 Node，使用画笔对象，不打开个人存档或系统输入。
// node scripts/test-pixel-life.cjs ../Desktopia-evidence/B9/actors/current --sheets
'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'), zlib=require('node:zlib');
const argv=process.argv.slice(2);
const target=argv.find(a=>!a.startsWith('--'));
const assess=argv.includes('--baseline'), sheets=argv.includes('--sheets'), quick=argv.includes('--quick');
if (target) fs.mkdirSync(target,{recursive:true});
const source=argv.find(a=>a.startsWith('--source='))?.slice(9);
global.window={};
for(const file of ['core','sprites','data','beasts','quad','vox','world','pet','dio']) {
  const dir=source&&['sprites','beasts','pet'].includes(file) ? source : path.resolve(__dirname,'../renderer/js');
  require(path.resolve(dir,file+'.js'));
}
const PP=window.PP, SPR=PP.SPR;
const all=Object.keys(PP.SPECIES), first=id=>PP.SPECIES[id].coats[0];
const actions=['idle','walk','run','eat','drink','groom','sleep','dance','type','pet','lie','knead'];
const opts=(sp,anim,t,d=1)=>{
  const par={species:sp,coatKey:first(sp),pal:SPR.PAL[sp][first(sp)],t,facing:d,anim,eyes:'open',mouth:'w',look:[0,0],ears:'up'};
  if (anim==='eat') par.mouth='chew';
  if (anim==='groom' || anim==='sleep' || anim==='drink') par.eyes='closed';
  if (anim==='lie') par.eyes='sleepy';
  if (anim==='dance') par.eyes='happy';
  if (anim==='type') {
    const beat=t%.6;
    par.keyPhase=(beat<.3?0:2)+(beat%.3<.087?1:0);
    par.keyAge=1000*(beat%.3);
    par.look=[par.keyPhase<2?-.6:.6,1];
  }
  if (anim==='pet') {
    const age=t%.8;
    par.anim='idle'; par.petting=Math.max(0,.7-age);
    par.stroke=age<.48?Math.sin(Math.PI*age/.48):0;
    par.strokeDir=d;par.strokeHead=true;
  }
  return par;
};
const eyeFractions=b=>{
  let n=Infinity;
  for(const [x,y,top] of b.eyes||[]) {
    let white=0;
    for(let i=x-1;i<=x+1;i++) for(let j=top+1;j<=y+1;j++) if(b.get(i,j)==='#ffffff') white++;
    n=Math.min(n,white);
  }
  return b.eyes?.length?n:0;
};
const runs={},stats={samples:0,blank:[],edges:[],feet:[],eyes:[],frames:runs,still:{}}, output=(name,body)=>{if(target)fs.writeFileSync(path.join(target,name),body)};
const edge=b=>{
  const m=b.d.length,w=b.w,c=i=>b.d[i]&&b.d[i]!==SPR.HP.RIM;
  for(let x=0;x<w;x++) if(c(x)||c(m-1-x))return true;
  for(let y=w;y<m-w;y+=w) if(c(y)||c(y+w-1))return true;
  return false;
};
function check(sp,anim){
  const left=new Set(),right=new Set(),n=quick?10:24;
  for (const d of (quick?[1]:[-1,1])) for (let k=0;k<n;k++) {
    const t=k*(anim==='idle'||anim==='sleep'||anim==='lie'?.187:anim==='type'?.033:.067);
    const p=opts(sp,anim,t,d),b=SPR.drawPet(p);
    if (!b.d.some(Boolean)||b.d.includes(undefined)) stats.blank.push({sp,anim,k,d});
    if (p.eyes==='open'&&anim!=='pet'&&eyeFractions(b)<3) stats.eyes.push({sp,anim,k,d});
    if (edge(b)) stats.edges.push({sp,anim,k,d});
    if ((anim==='walk'||anim==='idle') && SPR.STAND_WALK.has(sp)) {
      let n=0;
      for(let i=0;i<b.w;i++) if(b.raw(i,b.h-2))n++;
      if(!n)stats.feet.push({sp,anim,k,d});
    }
    (d===1?right:left).add(b.d.join('|'));
    stats.samples++;
  }
  const count=quick?right.size:Math.min(left.size,right.size);
  if(count<2)(stats.still[anim]||=[]).push(sp);
  return count;
}
// 逐毛色、姿态和场景量测最终色彩。像素缓冲直接上色，非空像素透明度为 255。
function auditColors() {
  const empty=()=>({px:0,chroma:0,light:0,glare:0});
  const percentages=m=>({px:m.px,...Object.fromEntries(['chroma','light','glare'].map(k=>[k,+(100*m[k]/m.px).toFixed(2)]))});
  const report={};
  for (const scene of [false,true]) {
    const coats={},total=empty();
    for(const sp of all)for(const [key,pal] of Object.entries(SPR.PAL[sp])) {
      const m=empty();
      for(const a of ['idle','walk','type','pet','eat','sleep']) {
        const b=SPR.drawPet({...opts(sp,a,.187),scene,pal,coatKey:key});
        for (const c of b.d) if(c) {
          const rgb=Number.parseInt(c.slice(1),16),[r,g,b]=PP.grade(rgb>>16,(rgb>>8)&255,rgb&255);
          const mx=Math.max(r,g,b), y=.2126*r+.7152*g+.0722*b;
          m.px++;
          if(mx-Math.min(r,g,b)>=90&&mx>=150)m.chroma++;
          if(y>=224)m.light++;
          if(y>=240)m.glare++;
        }
      }
      for (const [k,v] of Object.entries(m))total[k]+=v;
      coats[sp+'-'+key]=percentages(m);
    }
    const highest=k=>Object.entries(coats).sort((a,b)=>b[1][k]-a[1][k]).slice(0,6).map(([id,v])=>[id,v[k]]);
    const summary={...percentages(total),colorTop:highest('chroma'),glareTop:highest('glare')};
    report[scene?'scene':'mini']={summary,coats};
    console.log(scene?'风景':'极简',summary);
  }
  output('colors.json',JSON.stringify(report,null,2));
}
if(argv.includes('--colors'))auditColors();
// 轮流渲染极简和风景。先预热再计时，哈希在计时外计算，只比较同机的相对开销。
if(argv.includes('--bench')) {
  const hash=require('node:crypto').createHash('sha256');
  const samples=[];
  const poses=all.flatMap(sp=>actions.flatMap(a=>[false,true].map(scene=>({...opts(sp,a,.18),scene}))));
  for(const p of poses) hash.update(SPR.drawPet({...p}).d.join('|'));
  for(let i=-2;i<7;i++){
    const t=performance.now();
    for(const p of poses) SPR.drawPet({...p});
    if(i>=0)samples.push(+(performance.now()-t).toFixed(1));
  }
  const perf={frames:poses.length,samples,median:[...samples].sort((a,b)=>a-b)[3],digest:hash.digest('hex')};
  output('cost.json',JSON.stringify(perf,null,2));console.log(perf);
}
const start=performance.now();
if(!argv.includes('--images')) {
  for(const sp of all) runs[sp]=Object.fromEntries(actions.map(anim=>[anim,check(sp,anim)]));
  const elapsed=Math.round(performance.now()-start);
  stats.elapsed=elapsed;
  stats.averages=Object.fromEntries(actions.map(anim=>[anim,+(all.reduce((v,sp)=>v+runs[sp][anim],0)/all.length).toFixed(2)]));
  output('life.json',JSON.stringify(stats,null,2));
  console.log({elapsed,samples:stats.samples,empty:stats.blank.length,edge:stats.edges.length,feet:stats.feet.length,
    eyes:stats.eyes.length,still:stats.still,averages:stats.averages});
}
// 保存按物种与动作排列的画笔输出，无需安装图像库。
function sheet(name,poses,cols,scale=3){
  const w=cols*42*scale,h=Math.ceil(poses.length/cols)*42*scale, stride=w*3+1;
  const bytes=Buffer.alloc(h*stride), colors=new Map();
  for(let i=0;i<poses.length;i++){
    const b=SPR.drawPet(poses[i]),l=i%cols,r=Math.floor(i/cols),bg=(l+r)%2?[225,225,209]:[104,133,148];
    for(let y=0;y<42;y++) for(let x=0;x<42;x++){
      const c=b.get(x-5,y-8);
      if(c&&!colors.has(c)){const v=parseInt(c.slice(1),16);colors.set(c,PP.grade(v>>16,v>>8&255,v&255));}
      const rgb=colors.get(c)||bg;
      for(let py=0;py<scale;py++){
        let offset=((r*42+y)*scale+py)*stride+1+(l*42+x)*scale*3;
        for(let px=0;px<scale;px++){bytes[offset++]=rgb[0];bytes[offset++]=rgb[1];bytes[offset++]=rgb[2];}
      }
    }
  }
  const int=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
  const part=(type,arr)=>{const src=Buffer.concat([Buffer.from(type),arr]);return Buffer.concat([int(arr.length),src,int(zlib.crc32(src))]);};
  output(name+'.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),part('IHDR',Buffer.concat([int(w),int(h),Buffer.from([8,2,0,0,0])])),
    part('IDAT',zlib.deflateSync(bytes,{level:2})),part('IEND',Buffer.alloc(0))]));
}
if(sheets&&target){
  for(const a of actions) sheet(a,all.map(sp=>opts(sp,a,.185)),9);
  const featured=['cat','dog','rabbit','deer','sheep','fox','dragon','penguin','seal'];
  for(const a of ['walk','eat','groom','sleep','pet','type']) sheet(a+'-study',featured.flatMap(sp=>Array.from({length:8},(_,k)=>opts(sp,a,k*(a==='type'?.092:a==='sleep'?.45:.098)))),8,3);
  for(let i=0;i<all.length;i+=9)sheet('cycle-'+i,all.slice(i,i+9).flatMap(sp=>actions.map(a=>opts(sp,a,.17))),12,3);
  sheet('natural',all.map(sp=>opts(sp,'idle',.1)),9,1);
  sheet('bounds',['rabbit','arctichare'].flatMap(sp=>['walk','run'].flatMap(a=>Array.from({length:8},(_,i)=>({...opts(sp,a,i*.08),stepCycle:i/8})))),8,4);
  sheet('supper',all.map(sp=>({...opts(sp,'eat',.18),eyes:'closed'})),9,4);
}
if (!assess&&!argv.includes('--images')) {
  // 用画布落点验物理行为，避免只要画笔变了一个像素就判为合格。
  const draw=(a,t,z={})=>SPR.drawPet({...opts('cat',a,t),...z});
  const meal=draw('eat',.17), water=draw('drink',.17);
  assert.ok(meal.d.includes('#bd6345')&&!meal.d.includes('#3a8584'));
  assert.ok(water.d.includes('#3a8584')&&!water.d.includes('#bd6345'));
  for(const flag of ['portrait','atBowl','scene','back','transform']) {
    assert.ok(!draw('eat',.17,{[flag]:true}).d.includes('#bd6345'),flag);
    assert.ok(!draw('drink',.17,{[flag]:true}).d.includes('#3a8584'),flag);
  }
  assert.ok(!draw('eat',.17,{mouth:'w'}).d.includes('#bd6345'),'sniff');
  for(const t of [.048,.348]) {
    const press=draw('type',t),raise=draw('type',t+.064);
    const light=t<.3?'#ffc08e':'#8fddc9';
    assert.ok(press.d.includes(light)&&!raise.d.includes(light),'wrist');
    assert.ok(!press.d.includes('#f7a198')&&raise.d.includes('#f7a198'),'pad');
  }
  const feet=(t,stepCycle)=>{
    const b=SPR.drawPet({...opts('deer','walk',t),stepCycle});
    return b.d.filter((_,i)=>i>=26*b.w&&i%b.w>=6&&i%b.w<=22);
  };
  assert.deepEqual(feet(.11,.25),feet(.61,.25),'移动距离不变时应保持落蹄位置');
  assert.notDeepEqual(feet(.11,.25),feet(.11,.75),'半个步周期后另一只前蹄接地');
  for(const sp of ['rabbit','arctichare'])for(const d of [-1,1]){
    const soles=Array.from({length:8},(_,i)=>{
      const b=SPR.drawPet({...opts(sp,'run',0,d),stepCycle:i/8});
      const hit=[];
      for(let x=-3;x<35;x++){
        const c=b.get(x,28);
        if(c&&c!==SPR.HP.RIM)hit.push((x-16)*d);
      }
      return hit;
    });
    assert.ok(soles[2].some(x=>x<0)&&soles[5].some(x=>x>0),'兔子先蹬后脚再落前爪');
    assert.equal(soles[3].length,0,'兔子跃起时四肢离地');
  }
  assert.deepEqual(stats.blank,[]);
  assert.equal(stats.eyes.length,0,JSON.stringify(stats.eyes.slice(0,8)));
  assert.deepEqual(stats.feet,[]);
  assert.deepEqual(stats.edges,[]);
  assert.deepEqual(stats.still,{});
}
