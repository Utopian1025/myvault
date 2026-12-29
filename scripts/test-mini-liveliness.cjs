// node scripts/test-mini-liveliness.cjs <out>
// 隔离页面，以真实的行动生成器、鼠标注视、贴图与命中函数检查。绘图时不切实际桌面模式。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/main/live-pets');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  await page.exposeFunction('film',(name,url)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64')));
  const result=await page.evaluate(async()=>{
    const {G,Pet,SPECIES,SPR}=PP,s=G.save.settings,errors=[];
    if(window.petAPI||G.isle)throw Error('仅测试极简的临时档');
    Object.assign(s,{mode:'mini',size:3,sound:false,autoQuiet:false,quiet:false,peek:false,names:'never',reduceMotion:false});
    PP.ui.closeAll();G.bar=null;G.hoverPet=null;G.user.typing=false;
    const check=(truth,message)=>{if(!truth&&errors.length<27)errors.push(message)};
    function canvas(w,h){
      const c=document.createElement('canvas');c.width=w;c.height=h;
      return c.getContext('2d',{willReadFrequently:true});
    }
    const board=canvas(G.W,G.H),report={arrivals:0,painted:0,responses:0,suppressed:0,inside:0,beside:0,edges:0,air:0,silent:0,errors};
    const {mouse:M}=G;
    function create(id,side=1) {
      const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});p.interrupt(true);
      p.d.lop=false;
      Object.assign(p,{x:Math.round(G.W/2),y:G.ground,t:13.3,anim:'idle',eyes:'open',mouth:'w',look:[0,0],
        _shown:true,held:false,airborne:false,sleeping:false,blinkT:9,facing:side,transit:false,
        inDoor:false,outing:null,desktopArrival:null,inDen:false,isleHide:false,edgePeek:null,peek:false});
      Object.assign(M,{onScreen:false,down:false,lastMove:0});
      p.run('idle',function*(){this.anim='idle';yield 42;});
      return p;
    }
    function paint(p){
      const u=G.S;
      board.clearRect(0,0,G.W,G.H);
      p.render(board);
      const b=p._stamp;
      if(!b)throw Error('贴图未生成 '+p.d.species);
      const e=b.extent;
      check(e&&e.left>0&&e.right>0&&e.left<=20&&e.right<=20&&e.foot<=(p.held?5.5:1)&&e.top<=39,'格外 '+[p.d.species,p.anim,JSON.stringify(e)]);
      report.painted++;
      if(b.head&&p.anim!=='sleep') {
        const [x,y]=p.headPos;
        check(p.hit(x,y),'头部未命中 '+p.d.species+' '+p.anim);
        report.inside++;
      }
    }
    function strip(rows,cols=9){
      const w=132,h=131,ctx=canvas(w*cols,h*rows);
      return {add(p,row,j){
        const x=w*j,y=h*row;
        ctx.fillStyle=row%2?'#343949':'#edf0eb';ctx.fillRect(x,y,w,h);
        const sx=Math.floor(p.x)-w/2,sy=G.ground-(h-10);
        ctx.drawImage(board.canvas,sx,sy,w,h,x,y,w,h);
      },save:name=>film(name,ctx.canvas.toDataURL())};
    }
    const cast=Object.keys(SPECIES);
    const agile=cast.filter(id=>SPR.greets(id)>0);
    const near=strip(agile.length);
    for(const size of [1,2,3,4])for(const id of agile)for(const side of [-1,1]){
      s.size=size;
      const p=create(id,side),ox=p.x;
      // 1x 左侧 -15.63 在刺猬轮廓上，不可把可见刺尖当成透明桌面。
      // 先从仍未响应的真实像素确定轮廓，再到轮廓外测试主动伸爪。
      paint(p);
      const tip=board.getImageData(Math.floor(p.x+side*15.63*size),Math.floor(p.y-13*size),1,1).data[3];
      check(!!tip===p.hit(p.x+side*15.63*size,p.y-13*size),'边缘静帧 '+id);
      if(id==='hedgehog'&&side===-1&&size===1)check(tip>0,'刺尖回归点丢失');
      const d=side<0?SPR.greets(id)===1?15.63:17.83:18.15;
      Object.assign(M,{x:p.x+side*d*size,y:p.y-13*size,onScreen:true});
      let count=0,active=false;
      for(let j=0;j<155;j++){
        M.lastMove=Date.now()-j*1000/30;
        const dt=1/30;p.update(dt);
        const greet=p.eyeS?.greet;
        if(greet&&!active)count++;
        active=!!greet;
        if(j<=36||j%9===0){
          paint(p);
          const x=p.x+side*15.63*size,y=p.y-13*size;
          const alpha=board.getImageData(Math.floor(x),Math.floor(y),1,1).data[3];
          check(p.hit(x,y)===!!alpha,'刺尖与透明处 '+[id,side,size,j,alpha].join('/'));
          report.edges++;
          if(j<=32&&j%4===0&&size===3&&side===1)near.add(p,agile.indexOf(id),j/4);
          if(p.hit(M.x,M.y)){
            const alpha=board.getImageData(Math.floor(M.x),Math.floor(M.y),1,1).data[3];
            check(false,'挡住指针 '+[id,side,size,j,alpha].join('/'));
          }
          report.beside++;
        }
      }
      check(p.x===ox&&count===1&&!active&&!p.bubble,'回应重复、移动或无回应 '+[id,side,size,count,active].join('/'));
      report.responses+=count;
    }
    await near.save('greeting');
    s.size=3;
    for(const mode of ['quiet','focus','sleep','typing','reduced','food','drag','far','letter','no-pointer','note']){
      const p=create('cat');
      Object.assign(M,{onScreen:mode!=='no-pointer',x:p.x+(mode==='far'?55:17)*G.S,y:p.y-12*G.S,lastMove:Date.now()-230});
      s.quiet=mode==='quiet';s.reduceMotion=mode==='reduced';
      if(mode==='sleep')p.sleeping=true;
      if(mode==='typing')G.user.typing=true;
      if(mode==='drag')M.down=true;
      if(mode==='food')p.anim='eat';
      if(mode==='note')p.bubble={kind:'remind'};
      if(mode==='letter'){p.anim='type';p.keyBeat(Date.now());}
      if(mode==='focus')PP.F.pomo.phase='focus';
      p.updateLook(1/30);
      if(mode==='quiet'){
        check(p.eyeS?.greet&&!p.bubble,'安静模式保留动作');report.silent++;
      }else{check(!p.eyeS?.greet,'抢占操作 '+mode);report.suppressed++;}
      G.user.typing=false;s.quiet=false;s.reduceMotion=false;PP.F.pomo.phase='off';
    }
    const travel=['cat','dog','fox','fennec','arcticfox','lion','tiger','snowleopard','rabbit','arctichare','hedgehog','porcupine','hamster','marmot'];
    const route=strip(travel.length),stop=strip(5);
    for(const [row,id]of travel.entries()){
      const p=create(id);
      const [lo,hi]=PP.miniZone();
      p.x=lo+2;
      p.run('trail',function*(){yield this.goto(hi-2,true);this.anim='idle';yield 3;});
      let after=-1;
      for(let n=0;n<525;n++){
        const dt=1/30;
        p.update(dt);
        if(p.target==null)after++;
        if(after>=18)break;
        if(n>=5&&n<=21&&n%2===1){
          paint(p);
          route.add(p,row,(n-5)/2);
        }
        if(row<5&&after>=0&&after<=8){
          paint(p);
          stop.add(p,row,after);
        }
      }
      check(after>=18&&Math.abs(p.x-hi+2)<3.001&&p.anim==='idle'&&!p.deskTravel,id+' 未收势');
    }
    await route.save('travel');await stop.save('brake');
    for(const id of cast.filter(x=>SPECIES[x].gait==='hop')){
      for(const speed of [false,true])for(const side of [-1,1])for(const fps of [15,24,30,60])for(const distance of [4,11,19,36,59]){
        const p=create(id,side),[lo,hi]=PP.miniZone();
        p.x=(lo+hi)/2;
        const target=p.x+side*distance;
        p.run('trail',function*(){yield this.goto(target,speed);this.anim='idle';yield 2;});
        let previous=0,landed=false,moved=false;
        for(let n=0;p.target!=null&&n<600;n++){
          const previousX=p.x;
          p.update(1/fps);
          const z=p.floor-p.y;
          check(Number.isFinite(z)&&z>-.01&&side*(p.x-previousX)>=-.01,'跳跃越界 '+id);
          if(z>.001){report.air++;moved=true;}
          if(p.anim==='land')landed=true;
          if(p.anim==='idle')check(previous<.1,'半空截停 '+[id,speed,fps,distance,previous]);
          previous=z;
        }
        check(moved&&landed&&p.target==null&&Math.abs(p.x-target)<3.001&&Math.abs(p.floor-p.y)<.05,'到达失败 '+[id,distance,fps,speed]);
        report.arrivals++;
      }
    }
    function heldPixels(p){
      const b=p._stamp,e=b.extent,scale=G.S;
      const sub=b.fine||b;
      // 抱着时缓冲底部多 5 格，脚尖必须落在末行以内，且可见范围逐像素可命中。
      const last=sub.d.slice(-sub.w);
      check(last.every(px=>px==null),'脚尖贴到画布下缘 '+p.d.species+' '+JSON.stringify(e));
      const w=44*scale,h=48*scale,x0=Math.round(p.x)-w/2,y0=Math.round(p.y)-41*scale;
      const pix=board.getImageData(x0,y0,w,h).data;
      let missed=0,extra=0,inside=0;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const ink=pix[(j*w+i)*4+3]>=127,hit=!!p.hit(x0+i,y0+j);
        if(ink)inside++;
        if(ink&&!hit)missed++;
        if(!ink&&hit)extra++;
      }
      report.grabs.push({id:p.d.species,foot:e.foot,top:e.top,inside,missed,extra});
      check(inside>100&&!extra&&!missed,'拖着时命中 '+[p.d.species,inside,missed,extra]);
    }
    const wake=strip(agile.length);
    report.grabs=[];report.backOnGround=0;
    report.naps=0;report.reduced=0;report.interrupted=0;report.restart=0;
    PP.sleepTime=()=>false;
    G.user.lastActive=0;
    for(const [row,id] of agile.entries()){
      for(const mode of ['normal','reduce','interrupt']){
        s.reduceMotion=mode==='reduce';
        s.size=3;
        const p=create(id,row%2?-1:1);
        p.x=G.W*.73;
        p.sleepiness=()=>0;
        p.n.energy=100;
        p.run('sleep',PP.ACTIONS.sleep);
        let nap=false,start=false,seen=0,finished=false,aborted=false;
        for(let j=0;j<750;j++){
          p.n.energy=100;
          p.update(1/30);
          if(p.sleeping)nap=true;
          if(p.anim==='stretch'){
            start=true;
            check(s.reduceMotion?!p.loosen:p.loosen?.waking,'伸展来源 '+id+' '+mode);
            if(seen%5===0&&seen<45){
              paint(p);
              if(mode==='normal')wake.add(p,row,seen/5);
            }
            if(++seen===13&&mode==='interrupt'){
              Object.assign(M,{x:p.x,y:p.y-49,down:true,vx:0,vy:0});
              p.pickUp();aborted=true;
              p.update(1/30);
              paint(p);
              check(p.held&&p.anim==='held'&&!p.loosen&&!p.eyeS?.greet&&!p.deskTravel,'抱起残留 '+id);
              M.y=p.floor-184;M.vx=71;M.vy=-80;
              for(let k=0;k<6;k++){p.update(1/30);paint(p);}
              heldPixels(p);
              M.down=false;M.vx=M.vy=0;
              p.drop(0,0);
              for(let j=0;j<120&&p.airborne;j++)p.update(1/30);
              check(!p.held&&!p.airborne&&Math.abs(p.y-p.floor)<.02&&!p.loosen,'放手未落地 '+id);
              report.backOnGround++;
              report.interrupted++;
              break;
            }
          }else if(start){
            check(p.anim==='idle'&&!p.loosen&&seen>=44&&seen<=47,'伸展没有收回 '+[id,mode,p.anim,seen]);
            finished=true;if(s.reduceMotion)report.reduced++;else report.naps++;
            break;
          }
        }
        check(nap&&start&&(mode==='interrupt'?aborted:finished),'未醒来 '+[id,mode]);
        p.interrupt(true);
      }
    }
    s.reduceMotion=false;
    await wake.save('wake');
    for(const id of agile.filter(id=>SPR.greets(id)===1)){
      const p=create(id),[lo]=PP.miniZone();
      p.x=lo+15;
      p.run('trail',function*(){yield this.goto(lo+104,true);});
      for(let i=0;p.gen&&i<180;i++)p.update(1/30);
      check(p.deskTravel?.move>0&&p.anim==='idle','行动结束失去收脚 '+id);
      p.run('idle',function*(){this.anim='idle';yield 2;});
      p.update(1/30);
      check(p.deskTravel?.move>0,'换待机失去收脚 '+id);
      for(let i=0;i<14;i++)p.update(1/30);
      check(!p.deskTravel,'收脚未完成 '+id);
      report.restart++;
    }
    return report;
  });
  fs.writeFileSync(path.join(out,'motions.json'),JSON.stringify(result,null,2));
  if(result.errors.length)throw Error(JSON.stringify(result.errors));
  return result;
}
runPlaytest(play,{nativeGPU:false,viewport:{width:960,height:640},initialSettings:{mode:'mini'},async setup(page){
  await page.addInitScript(()=>{
    const bound=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>fn.name==='loop'?0:bound(fn);
    let seed=32041;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}}).catch(e=>{console.error(e);process.exitCode=1;});
