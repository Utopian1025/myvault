// node scripts/test-coffee-paws.cjs
// 咖啡工位和端杯动作。直接提交正式装配的角色与道具，不调用屏幕手或改写模型实现。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {ctx,P,A,pet,make,draw,pair,load,near}=require('./inspect-traveler.cjs')();
load('coffee');load('country');load('coffee3d');
require('./load-landscapes.cjs')(ctx);
const state={coffee:{}};
P.econ.E=()=>state;P.G.save.econ=state;
const station=Object.freeze({u:0,v:0,z:0,angle:0,scale:.8});
const durations={cplant:1.45,cpick:1.68,cdry:1.8,cturn:1.55,ccollect:1.4,chull:2.3,roastBeans:3.2,
  grindBeans:2.2,tamp:1.7,espresso:3.1,steam:2.3,art:2.8,bloom:1.8,pour:3.2,dilute:1.9,sip:1.75,carry:0};
const drinks=['latte','cappuccino','icedLatte','espresso','americano','icedAmericano','filter','flash'];
const baseQ={drink:'latte',roast:'medium',grind:'fine',art:'leaf',ice:false,sips:3,station};
const templates=new Set(),cat=pet('cat');
function frame(action='carry',phase=.47,options={}){
  const {drink='latte',species='cat',art=drink==='cappuccino'?'heart':'leaf',sips=3,
    roast='medium',grind='fine',time=2.43,walk=0,w=1024,h=618,extras={}}=options;
  const q=Object.freeze({...baseQ,drink,art,sips,roast,grind,
    ice:['flash','icedLatte','icedAmericano'].includes(drink),...extras});
  const dur=durations[action],el=phase*dur,carry=action==='carry';
  const field=!carry&&action.startsWith('c');
  const fp={p:species==='cat'?cat:pet(species),cup:carry||action==='sip'?q:null,
    work:carry?null:{tool:'use',verb:action,coffee:field?null:q}};
  const ps={w,h,t:time,dt:1/60,ph:time*4,dur,el,kind:carry?'hand':'use',tap:1,walking:walk>0,moving:walk>0,walk};
  if(field){
    const tree=action==='cplant'||action==='cpick',mill=action==='chull',k=tree?'coffeeTree':mill?'coffeeMill':'coffeeBed';
    const site=P.COUNTRY.sites('coffee').find(s=>s.kind===k&&(!tree||s.i===(action==='cplant'?2:0)));
    const u=site.u,v=site.v+(tree?2.7:2.5),z=P.DEST.surfZ('coffee',u,v);
    Object.assign(fp,{q:{u,v,z,lv:1},yaw:-Math.PI/2,pitch:tree?-.487:-.653});
    Object.assign(fp.work,{site,id:'coffee',record:state,origin:[u,v]});
  }else{
    const [u,v,z]=P.COFFEE3D.standing(q.station);
    Object.assign(fp,{q:{u,v,z,lv:1},yaw:q.station.angle-Math.PI/2,pitch:-.36});
  }
  const a=make(fp,ps,{id:field?'coffee':null});
  const hands=a.actualGrips?.map((p,i)=>({side:i?1:-1,p}))||[];
  const items=a.objects.map(({shape:m,transform:f,key})=>({m,f,key}));
  for(const {m,key} of items){
    // 奶缸里的液面逐帧和缸壁求交。只把确定不变的器具、咖啡杯、杯面和奶纹计作模板。
    if(key==='liquid/milk'||key?.startsWith('top/milk/'))continue;
    templates.add(m);
  }
  return {a,hands,items};
}
function run(){
  const data={branches:0,frames:0,carryFrames:0,peak:0,peakKind:'',coffeeMeshes:0,paired:0,grips:0,maxGap:0,maxMouth:0};
  const validate=(action,t,o={})=>{
    const q=frame(action,t,o),a=q.a;
    assert(q.hands.length===2&&q.hands.every(h=>h.p),'缺少双手 '+action);
    const paired=t===.5||action==='sip'&&t>.431&&t<.7;
    const result=paired?pair(a):draw(a);
    if(paired)data.paired++;
    if(result.vertices>data.peak){data.peak=result.vertices;data.peakKind=action;}
    for(const [i,h] of q.hands.entries()){
      const miss=near(h.p,a.frame.fore[i]);
      data.maxGap=Math.max(data.maxGap,miss);data.grips++;
      assert(miss<.003,action+' '+t+' '+a.who+' 握点分离 '+miss);
    }
    if(action==='sip'&&t>=.431&&t<=.718){
      assert(a.toMouth<.071*a.frame.height,'杯沿离嘴 '+a.who+' '+a.toMouth);
      data.maxMouth=Math.max(data.maxMouth,a.toMouth/a.frame.height);
    }
    data.frames++;
    if(action==='carry'||action==='sip')data.carryFrames++;
    return q;
  };
  for(const action of Object.keys(durations)){
    data.branches++;
    for(let j=0;j<=24;j++)validate(action,j/24);
  }
  for(const drink of drinks){
    for(const [w,h] of [[540,342],[848,511],[1664,702],[720,900]]){
      for(const sips of [3,2,1]){
        const o={w,h,drink,sips};
        const a=validate('carry',0,o),b=validate('sip',0,o);
        assert.deepEqual(b.hands,a.hands,'抬杯首帧不连续 '+drink);
        const c=validate('sip',.557,o);
        assert.notDeepEqual(b.hands,c.hands,'未端起 '+drink);
        const d=validate('sip',1,o);
        if(sips>1)assert.deepEqual(d.hands,a.hands,'放下杯子不连续 '+drink);
      }
      validate('carry',0,{w,h,drink,walk:1.4});
    }
  }
  for(const species of Object.keys(P.SPECIES)){
    validate('carry',0,{species});
    validate('sip',.521,{species});
    validate('art',.731,{species});
  }
  for(const roast of ['light','medium','dark'])for(const grind of ['fine','medium','coarse']){
    for(const art of ['heart','leaf','rosette'])for(const drink of ['latte','cappuccino']){
      validate('art',.814,{roast,grind,art,drink});
    }
    validate('tamp',.536,{roast,grind});
    validate('grindBeans',.573,{roast,grind});
  }
  // 同一台机器转动及平移后，正面视图中的握点必须一致。
  for(const step of ['espresso','steam']){
    const base=validate(step,.517);
    for(let i=1;i<=3;i++){
      const angle=i*Math.PI*.5,st={...station,u:23.64,v:18.61,z:7.4,angle};
      const rotated=validate(step,.517,{extras:{station:st}});
      for(let j=0;j<2;j++)for(let k=0;k<3;k++)assert(Math.abs(base.hands[j].p[k]-rotated.hands[j].p[k])<.001,'工位旋转后的握点不一致 '+step);
    }
  }
  const open=frame('carry',0,{extras:{stowed:true}});
  assert(!open.items.length&&!open.hands.length,'已收纳的杯子仍在手中');
  const hold=validate('carry',.5),start=hold.items[0].m;
  assert.equal(start,validate('carry',.7).items[0].m,'杯体模板未复用');
  for(const drink of ['latte','cappuccino','icedLatte','icedAmericano']){
    const fresh=validate('carry',0,{drink}),old=validate('carry',0,{drink,extras:{brewed:Date.now()-23*60000}});
    assert.equal(fresh.items[0].m,old.items[0].m,'放置后杯体模板改变 '+drink);
    assert(fresh.items.length>old.items.length,'放置后冰块或水汽仍在 '+drink);
    const half=validate('carry',0,{drink,extras:{brewed:Date.now()-15*60000}});
    assert(half.items.at(-1).f.k<fresh.items.at(-1).f.k,'放置后冰块或水汽未缩小 '+drink);
  }
  const reference=templates.size;
  const fluid=new Set();let bytes=0;
  for(let j=0;j<100;j++){
    const {items}=frame('art',j*.01);
    const parts=items.filter(x=>x.key==='liquid/milk');
    assert.equal(parts.length,1,'注奶时应恰有一份缸内液面');
    const {m}=parts[0];
    assert(m.P.length>0&&m.P.every(Number.isFinite)&&m.N.every(Number.isFinite)&&m.I.every(i=>3*i<m.P.length));
    const size=[m.P,m.N,m.C,m.M,m.I].reduce((a,v)=>a+v.byteLength,0);
    bytes=Math.max(bytes,size);
    fluid.add([m.I.length,...m.P.slice(0,6)].join(','));
  }
  assert(fluid.size>12&&bytes<65536,'奶缸液面停滞或膨胀 '+fluid.size+' / '+bytes);
  data.fluidShapes=fluid.size;data.maxMilkBytes=bytes;
  assert.equal(reference,templates.size,'连续帧产生新模板');
  data.coffeeMeshes=templates.size;
  const times={};
  for(const action of ['carry','art','espresso','roastBeans']){
    const values=[];
    for(let j=0;j<210;j++){
      const start=performance.now();
      const q=frame(action,(j%60)/60,{time:j/60});
      draw(q.a,false,false);
      if(j>=30)values.push(performance.now()-start);
    }
    values.sort((a,b)=>a-b);
    times[action]={median:+values[90].toFixed(3),p95:+values[171].toFixed(3)};
    if(action==='carry')data.carryVertices=draw(frame(action).a).vertices;
  }
  console.log(JSON.stringify({passed:true,...data,ms:times},null,2));
}
// --gpu 后跟截图目录、定格动作列表、可见宽高。使用真实游戏相机与 WebGL，仅预置站位和动作时刻。
// 例如 node scripts/test-coffee-paws.cjs --gpu ../Desktopia-evidence/B7pawsCafe art-66-latte,carry-50-cappuccino,sip-53-icedLatte 1000 600
async function gpu(){
  const {runPlaytest}=require('./playtest-browser.cjs');
  const out=path.resolve(process.argv[3]||'../Desktopia-evidence/B7pawsCafe');
  fs.mkdirSync(out,{recursive:true});
  const ids=(process.argv[4]||'roastBeans-63,grindBeans-61,tamp-52,espresso-52,steam-64,art-64,carry-50,sip-51,carry-50-cappuccino,sip-51-cappuccino').split(',');
  const width=+process.argv[5]||1000,height=(+process.argv[6]||600)+44;
  const options={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},
    async setup(page){
      page.setDefaultTimeout(120000);
      await page.addInitScript(()=>{
        window.requestAnimationFrame=()=>0;
        let n=53105;
        Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
      });
    }
  };
  await runPlaytest(async page=>{
    await page.evaluate(require('./observe-traveler.cjs'));
    const gpu=await page.evaluate(async durations=>{
      const I=PP.isle,D=I.fpDebug,pc=PP.COFFEE3D,g=PP.g3;
      if(!g.init()||!PP.COFFEE_HANDS)throw Error('手部模型或 WebGL 2 未加载');
      const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
      const env=PP.env.get();let sky='day';
      PP.env.get=()=>({...env,time:{...env.time,phase:sky},fx:{}});PP.season=()=>'summer';
      Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,pet3d:true,worldHigh:false,fpMouse:false,
        isleBg:true,fpQ:'fine',islePix:false,fpDist:0});
      await PP.HORIZON?.prepare(null).ready;
      if(!PP.JOURNEY.enter(true))throw Error('无法进入 3D 场景');
      const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
      const x=canvas.getContext('2d');
      const labels={cplant:'栽下咖啡苗',cpick:'摘一篮红果',cdry:'铺开红果',cturn:'翻动红果',
        ccollect:'收起干果',chull:'手摇脱壳',roastBeans:'摇锅烘焙',grindBeans:'手磨咖啡豆',
        tamp:'压实咖啡粉',espresso:'萃取浓缩',steam:'打奶泡',art:'注奶拉花',bloom:'闷蒸',
        pour:'注水',dilute:'加水',sip:'品饮'};
      const probe=window.travelerProbe;
      let last,hit=0;
      const paint=(fp,phase)=>{
        const now=performance.now();
        if(fp.work)fp.work.t0=now-phase*fp.work.dur;
        fp.last=now;fp.fade=0;
        x.clearRect(0,0,canvas.width,canvas.height);I.renderBack(x);I.renderFront(x);
        if(fp._herr||fp._err)throw Error(fp._herr||fp._err);
        if(probe.frames===hit||!probe.last?.eyes)throw Error('当前第一视角没有送显');
        hit=probe.frames;last=probe.last;
        if(gl.isContextLost()||gl.getError())throw Error('WebGL 错误');
      };
      window.poseShot=async id=>{
        const [name,progress,drink='latte',art=drink==='cappuccino'?'heart':'leaf',remaining,light,roast='medium',grind='fine',age]=id.split('-');
        const phase=progress==null ? .5:+progress/100;
        if(!(name in durations))throw Error('动作不合法 '+name);
        const field=name!=='carry'&&name.startsWith('c'),dest=field?'coffee':null;
        sky=light==='night'?'night':'day';
        if(PP.HORIZON&&!(await PP.HORIZON.prepare(dest).ready))throw Error('远景未就绪');
        if(dest!==I.dest()){I.travel(dest);D.rebuild();D.nav();}
        const fp=I.fpState(),e=PP.econ.E();
        const station=pc.station({do:'coffee',id:PP.FORT.PK.coffee});
        const coffee={drink,roast,grind,art,ice:['flash','icedLatte','icedAmericano'].includes(drink),
          station,sips:+remaining||3,totalSips:3,brewed:Date.now()-(+age||0)*60000};
        const task=name==='carry'?null:{k:'visual',tool:'use',verb:name,coffee:field?null:coffee,label:labels[name],
          t0:performance.now(),dur:durations[name]*1000};
        fp.work=null;fp.cup=null;
        const state=e.coffee||={};
        if(name==='sip'||name==='carry')state.cup=coffee;else delete state.cup;
        if(field){
          const tree=name==='cpick'||name==='cplant',mill=name==='chull';
          const kind=tree?'coffeeTree':mill?'coffeeMill':'coffeeBed';
          const site=PP.COUNTRY.sites('coffee').find(s=>s.kind===kind&&(!tree||s.i===(name==='cplant'?2:0)));
          if(!site)throw Error('找不到咖啡园站位 '+kind);
          const record=e.coffee||={};
          if(name==='cturn'||name==='ccollect')record.bed={start:Date.now()-(name==='cturn'?38000:98000)};
          else delete record.bed;
          if(name==='chull')PP.econ.give('coffeeDried',1);
          PP.DEST.tend?.(dest,name);
          const dist=tree?2.7:2.5,u=site.u,v=site.v+dist,z=PP.DEST.surfZ(dest,u,v);
          const h=PP.DEST.surfZ(dest,site.u,site.v)+(tree?3.42:mill?2.4:2.2);
          Object.assign(fp.q,{u,v,z,lv:1});fp.yaw=-Math.PI/2;fp.pitch=Math.atan2(h-z-PP.PROTAGONIST.eyeLevel(fp.p),dist*2.45);
          Object.assign(task,{id:dest,pk:site.pk,origin:[u,v],record:e,site});
        }else{
          const [u,v,z]=pc.standing(station);
          Object.assign(fp.q,{u,v,z,lv:station.lv});fp.yaw=station.angle-Math.PI/2;fp.pitch=-.36;
        }
        Object.assign(fp,{camD:0,camZ:null,eyeH:null,_cam:null,_camT:null,_hyaw:null,_hpit:null,
          aim:null,aimT:-Infinity,waitPick:null,_hlx:0,_hly:0,auto:null,mapGoal:null,vz:0,air:false,swim:false,
          _hwk:0,glide:false,fish:null,cup:name==='sip'||name==='carry'?coffee:null,work:task});
        g.cancelHover?.();const before=hit;
        paint(fp,phase);
        if(fp.waitPick){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));await new Promise(r=>setTimeout(r,0));}
        paint(fp,phase);
        if(hit===before||last.action!==name)throw Error(id+' 未画出目标动作 '+JSON.stringify(last));
        const r=I.rect(),c=document.createElement('canvas');c.width=r.vw;c.height=r.vh;
        c.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
        const png=c.toDataURL().split(',')[1];
        const shot={...last,id,png};
        if(name==='carry'&&light==='live'){
          coffee.id='test-'+drink;shot.sips=[];
          for(let n=3;n>0;n--){
            window.dispatchEvent(new KeyboardEvent('keydown',{key:'j',code:'KeyJ',bubbles:true,cancelable:true}));
            if(fp.work?.verb!=='sip'||fp.work.coffee.sips!==n)throw Error('J 键未开始品饮 '+n);
            paint(fp,.51);
            if(last.action!=='sip')throw Error('未呈现品饮动作 '+n);
            const sip={...last};
            fp.work.t0=performance.now()-fp.work.dur-10; D.tick(1/60); paint(fp,0);
            sip.left=PP.COFFEE.record().cup?.sips||0;
            if(sip.left!==n-1||fp.work)throw Error('口数未递减 '+n);
            shot.sips.push(sip);
          }
          if(PP.COFFEE.record().cup||fp.cup)throw Error('未喝完');
        }
        fp.work=null;fp.cup=null;
        return shot;
      };
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    },durations);
    const result={gpu,shots:[]};console.log(gpu);
    for(const id of ids){
      if(!/^[a-z0-9_-]+$/i.test(id))throw Error('机位名不合法');
      const shot=await page.evaluate(i=>window.poseShot(i),id);
      fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(shot.png,'base64'));delete shot.png;
      result.shots.push(shot);console.log(id,shot.count,shot.phase,shot.ms);
    }
    fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify(result,null,2));
    return {gpu,shots:result.shots.length};
  },options);
}
if(require.main===module){
  if(process.argv[2]==='--gpu')gpu().catch(e=>{console.error(e);process.exitCode=1;});
  else run();
}
module.exports={frame,durations};
