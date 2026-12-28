// 极简模式透明桌宠，用真正 Pet.render 和命中查询核对。只在临时浏览器存档运行。
// node scripts/test-mini-resolution.cjs 输出目录 [--before] [--quick]
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/main/mini-resolution');
const before=process.argv.includes('--before'),quick=process.argv.includes('--quick');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  await page.exposeFunction('picture',(name,raw)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(raw.split(',')[1],'base64')));
  const result=await page.evaluate(async ({quick,before})=>{
    const {G,Pet,SPECIES,SPR}=PP,ids=Object.keys(SPECIES),settings=G.save.settings;
    const check=(ok,s)=>{if(!ok)throw Error(s)};
    check(!G.isle&&!window.petAPI,'必须使用临时档');
    PP.ui.closeAll();
    // 对照同一姿态的原始网格，避免为看改前图切换真实存档或修改游戏配置。
    if(before) {
      const draw=SPR.drawPet;
      SPR.drawPet=p=>draw({...p,miniDetail:false});
    }
    Object.assign(settings,{mode:'mini',size:2,sound:false,autoQuiet:false,quiet:false,names:'never'});
    G.bar=null;
    function canvas(w,h,bg){
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)}
      return ctx;
    }
    function animal(id,coat=SPECIES[id].coats[0]){
      const p=Pet.create(id,coat,id,{shiny:false});p.interrupt(true);
      Object.assign(p,{x:146,y:267,anim:'idle',eyes:'open',mouth:'w',t:.48,look:[0,0],facing:1,blinkT:8,blinking:0,petting:0,
        airborne:false,held:false,expr:null,peek:false,inDoor:false,inDen:false,sleeping:false,hat:null,carry:null,
        _backView:false,_stamp:null,_head:null,eyeS:null,headX:0,headY:0,edgePeek:null,thrown:false,heat:0,
        _resume:null,_shown:true,desktopArrival:null,surf:null,doorClip:null,wade:0,outing:null});
      return p;
    }
    const c=canvas(292,292),put=(g,name)=>picture(name,g.canvas.toDataURL());
    function paint(p,scale){
      settings.size=scale;c.clearRect(0,0,c.canvas.width,c.canvas.height);p._stamp=null;p.render(c);
      const b=p._stamp;
      check(G.S===scale&&b&&b.inset,'尺寸或贴图缺失 '+p.d.species+' '+scale+'/'+G.S);
      return b;
    }
    const set=['cat','dog','rabbit','hedgehog','chick','fox','penguin','polarbear','crab','dragon','frog','arcticfox'];
    const states=[{},{look:[-.91,-.88]},{anim:'walk',stepCycle:.43,t:.79},{anim:'type',keyAge:48,leftBeat:true},
      {anim:'type',keyAge:48,leftBeat:false},{petting:.371},{anim:'sleep',eyes:'closed',sleeping:true}];
    const sheet=(w,h,cols,n)=>canvas(w*cols,h*Math.ceil(n/cols),'#283139');
    function cell(g,w,h,col,i,p,s){
      Object.assign(p,{x:w*.5|0,y:Math.round(h*.84)});
      if(p.keyAge!=null)p.lastBeat=Date.now()-p.keyAge;
      const b=paint(p,s),x=i%col*w,y=Math.floor(i/col)*h;
      g.fillStyle=['#414e5d','#e2c9ac','#b8c9bf','#384341'][(i+Math.floor(i/col))%4];g.fillRect(x,y,w,h);
      g.drawImage(c.canvas,x,y);
      return b;
    }
    const report={ids:ids.length,frames:0,before,details:0,clicks:0,miss:0,excess:0,bad:[],bounds:{},time:{}};
    const pair=sheet(112,108,9,ids.length),close=sheet(206,205,4,set.length),small=sheet(104,99,4,set.length);
    for(const [i,id]of ids.entries()){
      const b=cell(pair,112,108,9,i,animal(id),2);
      report.bounds[id]=[b.w,b.h,b.fine?.w,b.fine?.h,b.extent];
      report.details+=+(!!b.fine);
    }
    for(const [i,id]of set.entries()){
      cell(close,206,205,4,i,animal(id),4);
      cell(small,104,99,4,i,animal(id),2);
    }
    await put(pair,'all');await put(close,'idle');await put(small,'size2');
    const poses=sheet(142,144,states.length,states.length*6);
    for(const [i,id]of ['cat','rabbit','fox','penguin','shark','frog'].entries()){
      for(const [j,state]of states.entries())cell(poses,142,144,states.length,i*states.length+j,Object.assign(animal(id),state),3);
    }
    await put(poses,'poses');
    const quills=sheet(166,158,6,18);
    const situations=[{},{facing:-1,anim:'walk',t:.32,stepCycle:.61,target:88},{anim:'type',leftBeat:true,keyAge:38},{petting:.44},{anim:'sleep',eyes:'closed',sleeping:true},{anim:'curl'}];
    for(const [i,coat] of ['brown','white','shiny'].entries())for(const [j,state] of situations.entries()){
      const p=Object.assign(animal('hedgehog',coat==='white'?coat:'brown'),state);
      if(coat==='shiny')p.d.shiny=true;
      cell(quills,166,158,6,i*situations.length+j,p,4);
    }
    await put(quills,'quills');
    const beat=sheet(172,164,6,12);
    for(let i=0;i<12;i++){
      const p=Object.assign(animal('hedgehog'),i<6?{anim:'roll',t:i*.15,action:'roll'}:{anim:'type',keyAge:[31,119,198][i%3],leftBeat:i<9});
      cell(beat,172,164,6,i,p,4);
    }
    await put(beat,'beat');
    const focus=sheet(152,150,4,4);
    for(const [j,state] of [situations[0],situations[1],situations[3],situations[5]].entries())
      cell(focus,152,150,4,j,Object.assign(animal('hedgehog'),state),4);
    await put(focus,'focus');
    const test=quick?set:ids;
    for(const id of test)for(const size of quick?[2]:[...new Set([1.5,2.5,...PP.SIZES.map(row=>row[0])])])for(const side of quick?[1]:[-1,1]){
      const p=animal(id);p.facing=side;
      const b=paint(p,size);report.frames++;
      if(size>=2&&!before)check(b.fine?.w===2*b.w&&b.fine.h===2*b.h,id+' 未启用双倍像素');
      const width=c.canvas.width,arr=c.getImageData(0,0,width,c.canvas.height).data;
      const L=Math.max(0,p.x-Math.ceil(22*size)-2),T=Math.max(0,p.y-Math.ceil(41*size)-2);
      let bad=null,miss=0,ex=0;
      for(let y=T;y<=p.y+size+1;y++)for(let x=L;x<=p.x+22*size+2;x++){
        const ink=arr[4*(y*width+x)+3]>=127,hit=!!p.hit(x,y);report.clicks++;
        if(hit!==ink&&(ink||size>1)){
          if(!bad)bad={id,size,side,x,y,hit};
          if(ink)miss++;else ex++;
        }
      }
      report.miss+=miss;report.excess+=ex;
      if(bad&&report.bad.length<8)report.bad.push({...bad,miss,ex});
    }
    for(const scale of [1,2,4]){
      const samples=[],pet=test.map(name=>animal(name)),total=quick?7:12;
      for(let j=0;j<total;j++){
        const t=performance.now();
        for(const p of pet){p.t=.123*j;p.look=[Math.cos(p.t),Math.sin(p.t)];paint(p,scale);}
        const dt=(performance.now()-t)/pet.length;
        if(j>=2)samples.push(dt);
      }
      samples.sort((x,y)=>x-y);report.time[scale]={median:samples[samples.length>>1],max:samples.at(-1)};
    }
    return report;
  },{before,quick});
  fs.writeFileSync(path.join(out,'pet.json'),JSON.stringify(result,null,2));
  delete result.bounds;
  if(!before&&(result.excess||result.miss))throw Error(JSON.stringify(result.bad));
  return result;
}
runPlaytest(play,{nativeGPU:false,initialSettings:{mode:'mini'},async setup(page){
  await page.addInitScript(()=>{
    const bound=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>fn.name==='loop'?0:bound(fn);
    let seed=81;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}}).catch(e=>{console.error(e);process.exitCode=1;});
