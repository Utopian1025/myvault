// node scripts/test-bank-walk.cjs ../Desktopia-evidence/shore-walk [home,...] [winter]
// 从传送落点打开地图。连续点击钓点，不改坐标和镜头，按 L 选饵再收竿。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/shore-walk'),season=process.argv[4]||'summer';
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const rows=[],errors=[];
  const ids=await page.evaluate(async season=>{
    const P=window.PP,I=P.isle,D=I.fpDebug;
    const env=P.env.get();P.season=()=>season;P.env.get=()=>({...env,season,time:{...env.time,phase:'day'},fx:season==='winter'?{snow:1}:{}});
    if(!P.g3.init())throw Error('WebGL 2');
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,fpQ:'fine',islePix:false});
    P.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),c=document.createElement('canvas'),map=document.createElement('canvas');
    c.width=P.G.W;c.height=P.G.H;map.width=1120;map.height=746;
    const g=map.getContext('2d'),ctx=c.getContext('2d'),gl=P.g3.canvas().getContext('webgl2');
    const render=()=>{D.mapRender(g,map.width,map.height);return D.mapState();};
    const paint=()=>{
      f.last=performance.now();f.mx=f.my=null;
      ctx.clearRect(0,0,c.width,c.height);I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||gl.isContextLost()||gl.getError())throw Error('渲染失败 '+(f._herr?.message||''));
    };
    const open=()=>{if(!D.mapState())D.mapToggle();return render();};
    const press=b=>{if(!b)throw Error('找不到翻页');D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);return render();};
    window.walk={P,D,I,f,c,paint,open,press,map};
    return ['home',...P.DEST.LIST.filter(id=>P.DEST.B[id].wl!=null)];
  },season);
  for(const id of (process.argv[3]||'').split(',').filter(Boolean).length?process.argv[3].split(','):ids){
    try{
      const spots=await page.evaluate(async id=>{
        const {P,I,D,f,open,paint}=walk;
        if(D.mapState())D.mapToggle();
        P.hud.close();if(f.fish)D.fish();
        const dest=id==='home'?null:id;
        await Promise.all([P.HORIZON.prepare(dest).ready,P.ATLAS.warm(dest,1).ready]);
        I.travel(dest);D.rebuild();D.nav();
        f.keys.clear();f.freeMouse=false;f.mx=f.my=null;
        for(let k=0;k<16;k++)D.tick(1/30);
        paint();
        P.econ.give('bait_worm',12);
        const m=open();
        if(m.lv!==1)throw Error('落在其他楼层 '+m.lv);
        return m.stops.filter(p=>p.kind==='fish').map(p=>p.t);
      },id);
      if(!spots.length)throw Error('地图缺少钓位');
      for(const [index,t]of spots.entries()){
        const row=await page.evaluate(async({id,index,t})=>{
          const {D,I,P,f,c,open,paint,press,map}=walk;
          const coords=()=>[f.q.u,f.q.v,f.q.z].map(n=>+n.toFixed(3));
          const start=coords();
          let m=open();
          if(id==='metro')m=press(m.controls.find(b=>b[4]==='shelf:walk'));
          for(let n=0;n<m.pages&&!m.links.find(b=>b.p.t===t);n++)m=press(m.controls.find(b=>b[4]==='next'));
          if(index===0)await window.bankPhoto(id+'-map',map.toDataURL('image/jpeg',.92).split(',')[1]);
          const b=m.links.find(l=>l.p.t===t),p=b?.p;
          if(!p)throw Error('目录缺钓位 '+t);
          const pin=index%2===1||id==='home';
          const x=pin?m.r.X(p.u):b.x+b.w/2,y=pin?m.r.Y(p.v):b.y+b.h/2;
          D.mapClick(x,y);
          if(D.mapState()||(f.mapGoal||f.auto)?.address?.name!==t)throw Error('点击不对应 '+t+' '+JSON.stringify(f.mapGoal));
          let ticks=0,hits=0,water=0;
          while((f.auto||f.mapGoal)&&ticks<2600){
            D.tick(1/30);ticks++;
            if(f.swim)water++;
            if(D.blocked(f.q.u,f.q.v,f.q.z))hits++;
          }
          for(let k=0;k<16;k++)D.tick(1/30);
          const [u,v]=p.address.stand||[p.u,p.v];
          const distance=Math.hypot(f.q.u-u,f.q.v-v);
          paint();
          await window.bankPhoto(id+'-'+index,c.toDataURL('image/jpeg',.92).split(',')[1]);
          const at=D.castAt(null,null,false),assist=D.castAt(null,null,true);
          const angles=[];
          for(const d of [0,6,11,0]){
            P.G.save.settings.fpDist=d;
            for(let k=0;k<34;k++){
              f._camT=null;
              const cast=D.castAt(null,null,false),aim=p.address.aim;
              if(!cast||!aim||Math.hypot(cast.u-aim[0],cast.v-aim[1])>.025){
                throw Error(t+' 距离 '+d+' 第 '+k+' 帧未对准 '+JSON.stringify({cast,aim,bank:f.bankAim,q:f.q}));
              }
            }
            angles.push([d,+f.yaw.toFixed(4),+f.pitch.toFixed(4)]);
          }
          const startYaw=f.yaw;
          f._camT=null;f.yaw+=.24;D.castAt(null,null,false);
          if(f.bankAim||Math.abs(f.yaw-startYaw-.24)>.00001)throw Error(t+' 接管镜头失败');
          f.yaw=startYaw;f._camT=null;
          return {id,t,start,end:coords(),ticks,hits,water,distance:+distance.toFixed(3),pin,at,assist,angles,ok:!!at&&!!assist&&distance<.72&&!f.swim&&!hits&&!water&&!f.auto&&!f.mapGoal&&(I.dest()||'home')===id};
        },{id,index,t});
        rows.push(row);
        if(!row.ok)throw Error('到岸失败 '+JSON.stringify(row));
        await page.keyboard.press('l');
        const worm=page.locator('.tidepick button[data-b="worm"]');
        if(!await worm.count())throw Error(t+' 未打开选饵');
        await worm.click({force:true,timeout:4000});
        if(!await page.evaluate(()=>!!walk.f.fish&&walk.f.p.tool?.k==='rod'))throw Error(t+' 未抛竿');
        await page.keyboard.press('e');
        if(await page.evaluate(()=>!!walk.f.fish||!!walk.f.p.tool))throw Error(t+' 未收竿');
        row.rod=true;
      }
      console.log(id,spots.join(' · '));
    }catch(e){errors.push([id,e.message]);console.error(id,e.message.slice(0,340));}
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({season,rows,errors},null,2));
  }
  if(errors.length)throw Error('岸边导航失败 '+errors.map(([id])=>id).join(', '));
  return {season,walks:rows.length,casts:rows.filter(r=>r.rod).length,pins:rows.filter(r=>r.pin).length,center:rows.filter(r=>r.at).length,ticks:rows.reduce((s,r)=>s+r.ticks,0)};
},{viewport:{width:1056,height:692},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=91328;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
    await page.exposeFunction('bankPhoto',(name,jpg)=>fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(jpg,'base64')));
  }
}).catch(e=>{console.error(e);process.exitCode=1;});
