// node scripts/test-gondola-play.cjs ../Desktopia-evidence/B8lift [summer] [960] [640]
// 新档地图出发，走到可操作位置后按 E 选层。没有给角色或相机重新赋坐标。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/gondola'),season=process.argv[3]||'summer';
const viewport={width:Number(process.argv[4]||960),height:Number(process.argv[5]||640)};
fs.mkdirSync(out,{recursive:true});
const options={
  viewport,nativeGPU:process.env.DESKTOPIA_GPU==='1',
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.exposeFunction('photo',(name,jpg)=>fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(jpg,'base64')));
  }
};
runPlaytest(async page=>{
  const press=k=>page.keyboard.press(k);
  const initial=await page.evaluate(async season=>{
    const P=PP,I=P.isle,F=P.FORT,D=I.fpDebug;
    if(!P.g3.init())throw Error('WebGL');
    P.season=()=>season;
    const env=P.env.get();
    P.env.get=()=>({...env,season,time:{...env.time,phase:'day'},fx:season==='winter'?{snow:1}:{}});
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,fpQ:'fine',islePix:false});
    P.setView('isle');I.sync();I.fpStart();
    await Promise.all([P.HORIZON.prepare(null).ready,...F.LIFT.stops.map(lv=>P.ATLAS.warm(null,lv).ready)]);
    D.rebuild();D.nav();
    const f=I.fpState(),canvas=document.querySelector('#stage'),ctx=canvas.getContext('2d'),gl=P.g3.canvas().getContext('webgl2');
    const initial={...f.q};
    const check=(ok,msg)=>{if(!ok)throw Error(msg+' '+JSON.stringify({q:f.q,hot:D.hot()?.k,yaw:f.yaw,pitch:f.pitch,lift:f.lift?.phase,error:f._herr}));};
    let paints=0;
    function paint(){
      f.last=performance.now();f.mx=f.my=null;
      ctx.clearRect(0,0,P.G.W,P.G.H);I.renderBack(ctx);I.renderFront(ctx);paints++;
      check(!f._herr&&!gl.isContextLost()&&!gl.getError()&&!f.fade,'画面异常');
    }
    async function shot(name){
      paint();
      await window.photo(name,canvas.toDataURL('image/jpeg',.95).split(',')[1]);
    }
    const map=()=>{if(!D.mapState())D.mapToggle();paint();return D.mapState();};
    const focus=async (name,pin=false)=>{
      let m=map();
      const lookup=()=>m.links?.find(b=>b.p.kind==='lift');
      if(!lookup()&&m.controls.some(q=>q[4]==='list')){
        const c=m.controls.find(q=>q[4]==='list');
        if(!m.open&&!m.links?.length){D.mapClick(c[0]+c[2]*.5,c[1]+c[3]*.5);m=map();}
      }
      for(let j=0;j<m.pages&&!lookup();j++){
        const b=m.controls.find(q=>q[4]==='next');if(!b)break;
        D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);m=map();
      }
      const b=lookup(),p=b?.p;
      check(p,'地图无吊篮 '+JSON.stringify(m.stops.map(q=>[q.t,q.kind])));
      await shot(name+'-map');
      D.mapClick(pin?m.r.X(p.u):b.x+b.w/2,pin?m.r.Y(p.v):b.y+b.h/2);
      check(!D.mapState(),'吊篮地图未选中');
      let n=0;
      for(;n<4000&&(f.auto||f.mapGoal);n++){
        D.tick(1/30);
        check(!D.blocked(f.q.u,f.q.v,f.q.z)&&!f.swim,'步行被阻');
      }
      for(let j=0;j<18;j++)D.tick(1/30);
      const d=Math.hypot(f.q.u-p.u,f.q.v-p.v);
      for(let j=0;j<9;j++)paint();
      await shot(name+'-approach');
      check(d<.31,'没到吊篮口 '+JSON.stringify({d,n,from:initial,to:p}));
      check(D.hot()?.k==='lift'&&D.hot()?.lv===p.lv||D.hot()?.k==='lift'&&D.hot()?.lv===f.q.lv,'到站未对准风铃');
      return {n,d,lv:f.q.lv};
    };
    async function travel(to){
      check(f.lift?.to===to,'选层未响应');
      const from=f.q.lv,phases=new Set(),start={...f.q},fired=new Set();
      let steps=0,mid=0,peakSpeed=0;
      for(;f.lift&&steps<540;steps++){
        const old={...f.q};
        D.tick(1/30);
        check(!f.fade&&!f.air&&!f.swim&&!D.blocked(f.q.u,f.q.v,f.q.z),'行程碰撞');
        const speed=Math.hypot(old.u-f.q.u,old.v-f.q.v,(old.z-f.q.z)/2.45)*30;
        peakSpeed=Math.max(peakSpeed,speed);
        check(speed<=7,'乘客瞬移 '+speed);
        if(!f.lift)break;
        const {phase,t,idx,steps:parts}=f.lift,progress=t/parts[idx].duration;
        phases.add(phase);
        if(phase==='carry')mid++;
        const name=phase==='carry'?(progress>.81?'high':progress>.45?'mid':progress>.16?'low':null):
          ['in','open','out','rest'].includes(phase)&&progress>.56?phase:null;
        if(name&&!fired.has(name)){fired.add(name);await shot(from+'-'+to+'-'+name);}
        else if(steps%7===0)paint();
      }
      for(let j=0;j<20;j++)D.tick(1/30);
      await shot(from+'-'+to+'-land');
      check(!f.lift&&!f.air&&!f.swim&&mid>18&&f.q.lv===to&&phases.size===8,'没有正常下车 '+JSON.stringify([...phases]));
      check(P.G.save.settings.fpLast?.lv===to,'存档未在目标楼层');
      return {from,to,steps,mid,peakSpeed,start,exit:{...f.q},paints};
    }
    window.ride={P,I,D,F,f,focus,paint,shot,travel,check};
    return initial;
  },season);
  const rows=[];
  for(const to of [3,2,1]){
    const walk=await page.evaluate(to=>ride.focus('toward-'+to,to===2),to);
    await press('e');
    const valid=await page.evaluate(()=>{
      const buttons=[...document.querySelectorAll('.liftpick button[data-lv]')];
      const controls=[...document.querySelectorAll('.liftpick button')];
      return buttons.length===3&&buttons.every((b,i)=>+b.dataset.lv===i+1)&&
          buttons.filter(b=>b.disabled).length===1&&controls.every(b=>{
        const r=b.getBoundingClientRect();
        return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&r.width>20&&(b.disabled||b.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)));
      });
    });
    await page.screenshot({path:path.join(out,'panel-'+to+'.png')});
    if(!valid)throw Error('楼层按键缺失或遮挡 '+to);
    if(to===2){
      const rect=await page.locator('.liftpick button[data-lv="2"]').boundingBox();
      await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
    }else await press(String(to));
    const trip=await page.evaluate(to=>ride.travel(to),to);
    rows.push({walk,trip});
  }
  await page.evaluate(()=>ride.focus('rescue'));
  await press('e');await press('3');
  await page.evaluate(()=>{
    const {D,f,check}=ride;
    for(let j=0;j<75;j++)D.tick(1/20);
    check(f.lift?.phase==='carry','没在升降中');
  });
  await press('Space');await press('g');await press('Tab');
  await page.evaluate(()=>ride.check(ride.f.lift&&!ride.f.air&&!ride.D.mapState()&&!PP.hud.isOpen(),'出现冲突操作'));
  await press('r');
  await page.evaluate(async()=>{
    const {D,f,check,shot}=ride;
    check(!f.lift&&f.q.lv===1&&!D.blocked(f.q.u,f.q.v,f.q.z),'退出时卡住');
    await shot('rescue-land');
  });
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({initial,season,viewport,rows},null,2));
  return {initial,season,viewport,rows};
},options).catch(e=>{console.error(e);process.exitCode=1;});
