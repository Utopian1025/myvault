// node scripts/test-sky-flight.cjs out [farm,brook,home] [920x704] [auto|manual|chart|route] [起点]
// 隔离页面。只把初始关卡放在指定地点，随后的上艇、驾驶、换向、落地和重开均走正式控制器。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,order='farm,brook,home',size='912x714',mode='auto',begin='home',light='day',kind='cat']=process.argv.slice(2);
const ids=order.split(','),[width,height]=size.split('x').map(Number);
const landing=process.argv.includes('--landing'),eyes=process.argv.includes('--eyes'),switches=process.argv.includes('--switch');
const arc=process.argv.includes('--orbit-ramp');
fs.mkdirSync(out,{recursive:true});
const report={size,mode,begin,light,kind,order,frames:[],legs:[],issues:[]};
const write=()=>fs.writeFileSync(path.join(out,'test.json'),JSON.stringify(report,null,2));
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',persistOnReload:true,viewport:{width,height},async setup(page){
  page.setDefaultTimeout(180000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let a=8462075;
    Math.random=()=>((a=Math.imul(a,1664525)+1013904223>>>0)/4294967296);
  });
  page.on('console',m=>{if(m.type()==='error')console.warn(m.text().slice(0,290));});
}};
async function setup(page,reload=false){
 return page.evaluate(async({begin,light,kind,reload,landing,eyes})=>{
   const P=PP,I=P.isle,D=I.fpDebug,A=P.AIRWAYS,S=P.G.save.settings;
   const check=(v,msg)=>{if(!v)throw Error(msg);};
   check(P.g3.init(),'WebGL2');check(await P.g3.fullWorld(),'精细材质');
   const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
   const driver=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
   if(!driver||/swiftshader|software|llvmpipe/i.test(driver))throw Error(String(driver));
   const base=P.env.get(),phase=light==='rain'?'dusk':light;
   const hour=phase==='night'?23:phase==='dusk'?18.36:phase==='dawn'?6.23:12.75;
   const time={...base.time,hour,light:phase==='night'?.07:phase==='dusk'?.391:1,rise:6,set:18.15,minutes:Math.floor(hour*60),phase,season:'spring'};
   const rain=light==='rain'?.78:0;
   P.env.get=()=>({...base,time,fx:{rain,cloud:rain*.695,snow:0,wind:.19,dark:0,storm:false}});
   P.season=()=>'spring';
   P.G.save.flags.journalWelcome=1;
   Object.assign(S,{fpKeysHide:true,pet3d:true,fpFull:true,fpMouse:false,fpHands:true,fpQ:'fine',islePix:false,isleBg:true,weather:'sun',fpDist:eyes?0:7,worldHigh:false,fpAdaptive:false});
   await Promise.all([A.warm('home'),P.HORIZON.prepare(null).ready,P.HORIZON.prepare(begin==='home'?null:begin).ready,document.fonts.load('19px "Desktopia Brush"'),document.fonts.load('15px "Desktopia Ledger"')]);
   check(P.JOURNEY.enter(true),'进入世界');
   if(!reload&&begin!=='home')I.travel(begin);
   const f=I.fpState();
   if(kind&&kind!==f.p.d.species){
     const coat=P.SPECIES[kind].coats[0],copy=P.Pet.create(kind,coat,'试航');
     f.p.d.species=kind;f.p.d.coat=coat;f.p.pal=copy.pal;
   }
   D.nav();
   const cv=document.createElement('canvas'),g=cv.getContext('2d');
   cv.width=P.G.W;cv.height=P.G.H;
   let prev=null,watch=0;
   function paint(j=0,snap=false){
     let t=performance.now();
     for(let i=0;i<j;i++)D.tick(1/30);
     f.last=performance.now();g.clearRect(0,0,cv.width,cv.height);
     I.renderBack(g);I.renderFront(g);
     check(!f._herr&&!f._err&&!gl.getError()&&!gl.isContextLost(),'绘制错误 '+(f._herr||f._err));
     const m=D.sailChart(),p=f.voyage;
     const current=I.dest()||'home';
     if(p){
       check(p.camera&&p.camera.eye.every(Number.isFinite),'未送显');
       if(prev&&prev.from===p.source&&p.t>=prev.t){
         const distance=Math.hypot(p.x-prev.x,p.y-prev.y,(p.z-prev.z)/A.K);
         check(distance<=(p.t-prev.t)*40+.053,'空中位置跳变 '+distance);
       }
       prev={...p,from:p.source};
       if(p.phase==='fly')watch++;
     }
     const r=I.rect();
     const row={current,area:[r.vx0,r.vy0,r.vw,r.vh],duration:performance.now()-t,chart:m?.selected.key,controls:m?.areas,
       path:f.auto?.pts?.length,step:f.auto?.i,q:[f.q.u,f.q.v,f.q.z],walk:!!f.auto,
       blocked:!p&&D.bodyHits(f.q.u,f.q.v,f.q.z,5.1),floor:!p&&D.surf(f.q.u,f.q.v,f.q.z+.12).z,air:f.air,swim:f.swim};
     if(p)Object.assign(row,{auto:p.auto,view:p.view,t:p.t,phase:p.phase,target:p.target,cam:p.camera,speed:p.speed,island:p.island,range:p.range,
       yaw:p.yaw,spot:[p.x,p.y,p.z],near:p.full,warn:p.warning,watch,buttons:p.areas,left:A.course(P.SAILING.shipAt(p),A.get(p.target)).d});
     if(landing){
       if(!p)Object.assign(row,{cam:D.cam(),yaw:f.yaw,look:f.pitch});
       else {
         const walk=P.SAILING.crossing(p);
         if(walk)row.gangway=walk.progress;
         row.detail=p.detail;row.orbit=p.orbit;
         if(p.phase==='land')check(p.detail>.999&&p.full,'下降开始时还在显示远岛外壳');
         if(p.phase==='leave'&&walk?.progress<.99)check(p.detail>.999,'踏上跳板后仍未绘制完整岸景');
       }
       row.mode=S.fpDist;row.head=p?.fromEyes;
     }
     return {row,png:snap?cv.toDataURL('image/jpeg',.977).split(',')[1]:null};
   }
   window.flyingCheck={paint,f,gl,cv};
   return {driver,places:A.shells.size,hidden:document.hidden,initial:paint(3).row};
 },{begin,kind,light,reload,landing,eyes});
}
async function run(page){
 report.setup=await setup(page);
 const tab=page.keyboard,key=code=>tab.press(code);
 let row,last='start',step=0;
 const paint=async (tag='',j=0)=>{
   const r=await page.evaluate(({j,tag})=>flyingCheck.paint(j,!!tag),{j,tag});
   row=r.row;report.frames.push({...row,tag,step:++step});
   if(tag){
     fs.writeFileSync(path.join(out,tag+'.jpg'),Buffer.from(r.png,'base64'));write();
     console.log(tag,row.current,row.phase||row.chart||'-',row.view||'-',row.warn||'',row.walk?row.step+'/'+row.path:'',Math.round(row.left||0));
   }
   return row;
 };
 const click=async op=>{
   const hit=(row.controls||row.buttons)?.find(r=>r[4]===op);
   assert(hit,'缺少入口 '+op);
   const [x,y,w,h]=hit,[fx,fy]=row.area;
   const tx=fx+x+w*.5,ty=fy+y+h*.5;
   const target=await page.evaluate(([x,y])=>{const n=document.elementFromPoint(x,y);return n?.id==='stage'?null:n?.outerHTML.slice(0,87)||'page';},[tx,ty]);
   assert(!target,'有界面遮住入口 '+op+' '+target);
   await page.mouse.click(tx,ty);
 };
 const tick=async(n=1)=>paint('',n);
 await paint('00-port');
 for(let [j,id]of ids.entries()){
   const pre=String(j+1).padStart(2,'0')+'-'+id;
   if(mode==='route'&&!j){
     await key('g');
     await page.locator('.routebook [data-cmd=sail]').click({timeout:5000});
   }else await key('o');
   await paint(pre+'-atlas',0);
   assert(row.chart,'航图没有打开');
   await click('to:'+id);await page.waitForTimeout(140);await paint(pre+'-aim');
   assert.equal(row.chart,id);
   if(mode==='chart'){await key('Escape');await tick(1);assert(!row.chart);continue;}
   await click(mode==='manual'&&j===0?'manual':'go');
   await tick(1);
   assert(!row.chart,'选择后没有关闭');
   assert(row.walk||row.phase,'没有出发');
   for(let k=0;row.walk&&k<80;k++)await tick(9);
   await paint(pre+'-at',1);assert(row.phase,'步行没有到达泊位');
   if(landing)assert.equal(row.view,eyes?'cabin':'chase','起步没有沿用玩家视角');
   let seen=new Set(),taking=false,offset=0,drove=false,viewed=false,restored=false;
   for(let k=0;k<580&&row.phase;k++){
      const phase=row.phase;
      // 在踏板上实转一周。动作与人物速度不变，按实际送显时刻测量，离开后检查步行偏好。
      const spin=arc&&landing&&!eyes&&!switches&&j%4===0&&phase==='leave'&&row.gangway<.999;
      if(spin){
        const n=(1-row.gangway)*Math.PI*2;
        await page.evaluate(({id,n})=>{
          const yaw=PP.AIRWAYS.get(id).berth.yaw+n;
          PP.isle.orbit({yaw,pitch:-.242});
          const q=PP.isle.orbit();
          if(!q||Math.abs(q.yaw-yaw)>1e-6)throw Error('无法在栈桥上转视角');
        },{id,n});
      }
      if(landing&&switches&&phase==='leave'&&row.gangway<.97&&j%2===1){
        const step=row.gangway>.66?0:row.gangway>.29?1:2,tag='view'+step;
        if(!seen.has(tag)){
          const next=({chase:'cabin',cabin:'high',high:'chase'})[row.view];
          await key('v');await paint(pre+'-'+tag,0);seen.add(tag);
          assert.equal(row.view,next,'上岸途中无法切换');
        }
      }
      if(!seen.has(phase)){
        seen.add(phase);await paint(pre+'-'+phase,phase==='land'?13:phase==='board'?19:phase==='rise'?24:4);
      }
      if(phase==='fly'&&mode==='manual'&&!j&&!drove){
        await tab.down('w');await tab.down('d');await tab.down('Space');
        await paint(pre+'-wheel',18);assert(!row.auto&&row.speed>0,'无法自主加速');
        await tab.up('d');await tab.up('Space');await paint(pre+'-wind',28);await tab.up('w');
        await key('v');await paint(pre+'-eyes',16);assert.equal(row.view,'cabin');
        await key('v');await paint(pre+'-high',20);
        await key('v');await paint(pre+'-follow',18);
        await key('e');await tick(1);assert(row.auto,'未接回领航');drove=true;
      }
      if(phase==='fly'&&!taking&&row.left>93){
        taking=true;await paint(pre+'-cross',3);
      }
      if(phase==='fly'&&mode==='reload'&&!j&&!restored&&row.t>7.46){
        const before=row;
        await page.evaluate(()=>{PP.isle.checkpoint();PP.save.write();});
        await page.reload();await setup(page,true);await paint(pre+'-restore');
        assert(row.spot&&Math.hypot(...row.spot.map((v,i)=>v-before.spot[i]))<6.6,'航程未恢复');
        restored=true;
      }
      if(row.island===id&&row.near&&!viewed&&row.left>10&&row.left<81){viewed=true;await paint(pre+'-arrival',1);}
      if(row.warn&&row.warn.startsWith('靠近')){await page.waitForTimeout(50);offset++;}
      // 按原轨迹多留三帧，既不更改按键持续时间也不插入额外时间步。
      const capture=landing&&row.phase==='leave'&&row.gangway<.97?row.gangway<.28?'foot':row.gangway<.68?'bridge':'step':null;
      if(capture&&!seen.has(capture)){seen.add(capture);await paint(pre+'-'+capture,spin?1:5);}
      else if(spin){
        const turn='orbit'+Math.floor(12*(1-row.gangway));
        await paint(seen.has(turn)?'':pre+'-'+turn,1);seen.add(turn);
      }else await tick(row.phase==='fly'?7:5);
   }
   await paint(pre+'-ground',7);
   const lastRow=row;
   assert(!row.phase&&!row.walk&&row.current===id,'未靠泊 '+JSON.stringify(row));
   assert(!row.blocked&&!row.air&&!row.swim&&Math.abs(row.q[2]-row.floor)<.05,'降落异常');
   await tab.down('w');await paint(pre+'-walk',14);await tab.up('w');
   if(landing)assert.equal(row.mode,eyes?0:7,'乘艇中临时切换影响原步行偏好');
   const stride=Math.hypot(row.q[0]-lastRow.q[0],row.q[1]-lastRow.q[1]);
   assert(stride>.27&&!row.blocked&&!row.swim,'无法走下泊位 '+stride);
   report.legs.push({id,seen:[...seen],offset,drove,stride});write();
 }
 write();
 return {size,mode,begin,light,order,legs:report.legs,frames:report.frames.length};
}
runPlaytest(run,opts).catch(err=>{report.issues.push(err.stack||String(err));write();console.error(err);process.exitCode=1;});
