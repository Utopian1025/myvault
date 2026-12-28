// 实际像素、不透明命中、动作接触表。Node 不打开本机存档。画图需要本地已有的 pngjs。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/tiny/new');
const before=process.argv.find(a=>a.startsWith('--from='))?.slice(7);
const probe=process.argv.includes('--probe');
fs.mkdirSync(out,{recursive:true});
global.window={};
for(const f of ['core','sprites','data','beasts','quad','vox','world','pet','dio']){
  const dir=before&&['pet','sprites','beasts','quad'].includes(f)?before:path.resolve(__dirname,'../renderer/js');
  require(path.resolve(dir,f+'.js'));
}
const {PP}=window,{SPR,G}=PP,keys=Object.keys(PP.SPECIES),palette=sp=>Object.keys(SPR.PAL[sp]);
G.W=928;G.H=572;G.ground=549;G.save={settings:{size:2,isle:false,mode:'mini'}};
function draw(sp,anim='idle',extra={},coat=palette(sp)[0]){
  const p={species:sp,coatKey:coat,pal:SPR.PAL[sp][coat],t:.331,anim,facing:1,eyes:'open',mouth:'w',look:[0,0],ears:'up'};
  if(anim==='sleep')p.eyes='closed';
  if(anim==='held')Object.assign(p,{stretch:.35,eyes:'wide'});
  if(anim==='type')Object.assign(p,{keyPhase:1,keyAge:47,look:[-.64,.86]});
  return SPR.drawPet({...p,...extra});
}
// --pixels 为复核画笔优化而设。绘制相同动作，逐物种汇总输出的完整像素与锚点。
if(process.argv.includes('--pixels')){
  const {createHash}=require('node:crypto'),report={frames:0,actors:{}};
  for(const sp of keys){
    const hash=createHash('sha256');
    for(const coat of palette(sp))for(const facing of [-1,1]){
      for(const [i,anim] of ['idle','sit','walk','run','jump','fall','eat','sleep','type','type','held','held','dance','knead','lie','groom'].entries()){
        const t=.11+i*.177;
        const b=draw(sp,anim,{t,facing,stretch:i%2?.1:.46,swing:3.2*(i%2?-1:1),keyPhase:i%2?1:3,
          look:[Math.cos(t),Math.sin(t)],scene:i%3===2},coat);
        hash.update(JSON.stringify([b.w,b.h,b.head,b.eyes,b.d]));report.frames++;
      }
    }
    report.actors[sp]=hash.digest('hex');
  }
  fs.writeFileSync(path.join(out,'pixels.json'),JSON.stringify(report,null,2));
  console.log('frames',report.frames);
}
function sheet(tag,poses,n=5,sc=2,cast=keys){
  if(process.argv.includes('--check'))return;
  const {PNG}=require('pngjs'),w=48*sc,h=54*sc,cols=n*poses.length;
  const im=new PNG({width:w*cols,height:h*Math.ceil(cast.length/n)});
  const colors=new Map();
  for(const [i,sp] of cast.entries())for(const [j,pose] of poses.entries()){
    const x0=(i%n*poses.length+j)*w,y0=Math.floor(i/n)*h;
    const b=Array.isArray(pose)?draw(sp,...pose):draw(sp,pose);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const c=b.get(Math.floor(x/sc)-8,Math.floor(y/sc)-11)||((i+j)%2?'#eae0cb':'#38445a');
      if(!colors.has(c)){
        const hex=c.length===4?c.slice(1).split('').map(a=>a+a).join(''):c.slice(1,7);
        colors.set(c,(parseInt(hex,16)*256+255)>>>0);
      }
      im.data.writeUInt32BE(colors.get(c),((y0+y)*im.width+x0+x)*4);
    }
  }
  fs.writeFileSync(path.join(out,tag+'.png'),PNG.sync.write(im));
}
sheet('hold',['idle',['held',{stretch:.45,swing:-3.1}],['held',{stretch:.18,swing:2.8,eyes:'open',look:[-.46,-.6]}]]);
sheet('run',['sit','run','jump','sleep'],5);
sheet('mouse',[['idle',{look:[0,-1]}],['idle',{look:[0,1]}],['type',{keyPhase:1}],['type',{keyPhase:3,look:[.64,.86]}]],5);
sheet('cast-1x',['idle','held','type'],9,1);
sheet('detail',['idle',['held',{swing:3.15,stretch:.33}],['held',{swing:-3.15,stretch:.26}],['held',{eyes:'open',look:[0,-.68],stretch:.18}],['jump',{eyes:'wide'}],['fall',{eyes:'wide'}]],1,3,
  ['cat','rabbit','duck','octopus','camel','bat','gardeneel','shark']);

// 逐格判断真实可见区、透明区。以一个源像素作浅边宽容，照顾 1× 下的爪尖和长耳。
const stats={skins:0,held:0,ink:0,miss:0,empty:0,far:0,noWhite:0,gaps:0,edge:0,locked:0,eelPoses:0,driftingSand:0};
const actors=[];
function count(a,key,n=1){a[key]=(a[key]||0)+n;stats[key]+=n;}
function extraIslands(b){
  const {w,h,d}=b,seen=new Uint8Array(d.length),found=[];
  for(let i=0;i<d.length;i++)if(!seen[i]&&d[i]){
    const fifo=[i];seen[i]=1;
    for(let head=0;head<fifo.length;head++){
      const k=fifo[head];
      for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
        const col=k%w+u,m=k+w*v+u;
        if(col>=0&&col<w&&m>=0&&m<w*h&&d[m]&&!seen[m]){seen[m]=1;fifo.push(m);}
      }
    }
    found.push(fifo.length);
  }
  return found.sort((x,y)=>y-x).slice(1).filter(n=>n>=6);
}
for(const sp of keys) {
  const own={sp};actors.push(own);
  const a=Object.create(PP.Pet.prototype);
  Object.assign(a,{d:{species:sp},x:420,y:440,scaleMul:1,peek:false,anim:'idle',_headPose:'idle'});
  for(const coat of palette(sp)){
    count(own,'skins');
    for(const facing of [-1,1]){
      if(sp==='gardeneel'){
        const base={...SPR.PAL[sp][coat]},pal={...base,sand:'#fa0101',sandDark:'#ff0001'};
        const usesSand=(anim,pose)=>{
          const a=draw(sp,anim,{...pose,pal:base},coat),b=draw(sp,anim,{...pose,pal},coat);
          return a.d.some((c,i)=>c!==b.d[i]);
        };
        if(!usesSand('idle',{facing}))throw Error('地面状态沙窝对照失效 '+coat);
        for(const anim of ['held','jump','fall'])for(let i=0;i<24;i++){
          const pose={t:i/7,stretch:.22,swing:3.3*Math.cos(i*.4),facing};
          count(own,'eelPoses');
          if(usesSand(anim,pose))count(own,'driftingSand');
        }
      }
      const l=draw(sp,'held',{swing:-3.2,facing},coat),r=draw(sp,'held',{swing:3.2,facing},coat);
      if(l.d.every((c,i)=>r.d[i]===c))count(own,'locked');
      for(const [t,stretch,swing] of [[.13,.07,0],[.48,.24,-3.2],[.82,.46,3.2],[1.3,.36,-1.4]]){
        const b=draw(sp,'held',{t,stretch,swing,facing},coat);
        count(own,'held');
        if((b.eyes||[]).length!==(['camel','gardeneel'].includes(sp)?1:2)||b.eyes.some(([x,y,top])=>{
          let glint=0,white=0;
          for(let i=top+1;i<=y+1;i++)for(let j=x-1;j<=x+1;j++){
            if(b.get(j,i)==='#ffffff')white++;
            if(b.get(j,i)==='#98c9ef')glint++;
          }
          return white<3||!glint;
        }))count(own,'noWhite');
        if(extraIslands(b).length)count(own,'gaps');
        if(b.d.some((c,i)=>c&&(i<b.w||i>=b.d.length-b.w||!((i+1)%b.w)||!(i%b.w))))count(own,'edge');
      }
    }
  }
  for(const anim of ['idle','run','sleep','type'])for(const S of [1,2,4]){
    G.save.settings.size=S;const b=draw(sp,anim);
    Object.assign(a,{_stamp:b,_head:b.head,anim,_headPose:anim});
    for(let y=-8;y<32;y++)for(let x=-4;x<36;x++){
      const px=a.x+(x-15.5)*S,py=a.y+(y-30.5)*S;
      const hit=a.hit(px,py);
      if(b.get(x,y)){count(own,'ink');if(!hit)count(own,'miss');}
      else if(hit){
        count(own,'empty');
        let near=false;
        for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(b.get(x+i,y+j))near=true;
        if(!near)count(own,'far');
      }
    }
  }
}
fs.writeFileSync(path.join(out,'cast.json'),JSON.stringify({stats,actors},null,2));
console.log(stats);
if(!probe){
  const assert=require('node:assert/strict');
  assert.equal(keys.length,45);
  assert.equal(stats.skins,139);
  assert.equal(stats.held,stats.skins*8);
  for(const tag of ['miss','far','noWhite','gaps','edge','locked','driftingSand'])assert.equal(stats[tag],0,tag+JSON.stringify(actors.filter(o=>o[tag])));
}
// 相同姿势分两类。计时仅含生成像素，不把文件、浏览器、整个游戏帧率混进来。
if(process.argv.includes('--bench')){
  const runs={};
  for(const [kind,poses] of Object.entries({routine:['idle','walk','run','sleep','type'],air:['held','jump','fall']})){
    const batch=keys.flatMap(sp=>poses.flatMap(a=>[0,.21,.44,.83].map(t=>[sp,a,{t,swing:3*Math.sin(t*6),stretch:.22,headX:t>.5?1:0}])));
    const times=[];
    for(let r=-3;r<9;r++){
      const start=performance.now();
      for(const [sp,a,o] of batch)draw(sp,a,o);
      if(r>=0)times.push(+((performance.now()-start)*1000/batch.length).toFixed(2));
    }
    runs[kind]={count:batch.length,times,medianUs:times.slice().sort((a,b)=>a-b)[4]};
  }
  fs.writeFileSync(path.join(out,'paint.json'),JSON.stringify(runs,null,2));
  console.log(runs);
}
