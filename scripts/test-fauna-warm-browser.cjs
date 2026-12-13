// 临时档实机复核。node scripts/test-fauna-warm-browser.cjs 证据目录 [models|routes|startup|resume|fallback|all] [地点,地点|*]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,mode='all',places='forest,jungle,pasture,sea,metro,brook']=process.argv.slice(2);
if(!out||!['models','routes','startup','resume','fallback','all'].includes(mode))throw Error('需要指定输出目录和正确的复测项目');
fs.mkdirSync(out,{recursive:true});
const write=(name,data)=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2));
const png=(name,data)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data,'base64'));
const distribution=list=>{
  const s=[...list].sort((a,b)=>a-b);
  const at=k=>{const x=k*(s.length-1),i=Math.floor(x);return +(s[i]+(x-i)*(s[Math.ceil(x)]-s[i])).toFixed(3);};
  return {min:at(0),p50:at(.5),p95:at(.95),max:at(1)};
};

// 以真实 Worker 送达的对象身份判断命中，避免用耗时推断模型来源。
function instrument({freeze=false,observe=false}){
  if(freeze)window.requestAnimationFrame=()=>0;
  const q=window.faunaQA={batches:[],frames:[],shapes:new WeakMap(),seen:new WeakMap(),errors:[],live:0};
  q.bind=()=>{
    const P=window.PP,F=P?.PET3DM;
    if(!F||q.bound)return;
    q.bound=true;
    const original=F.put;
    F.put=function(m,p,...args){
      const capture=m.capturePet;
      let shape;
      if(capture)m.capturePet=function(t,...a){shape=t;return capture.call(this,t,...a);};
      const t0=performance.now();
      try{return original.call(this,m,p,...args);}
      finally{
        const ms=performance.now()-t0;
        if(capture)m.capturePet=capture;
        const species=p.d.species,aqua=F.SP[species]?.aqua;
        if(!shape&&aqua)shape=P.AQUA.avatar(aqua,p.d.shiny?'shiny':p.d.coat,/sleep|lie|nap/.test(p.anim)||!!p.sleeping);
        const first=q.seen.get(shape),dest=P.isle.dest(),pk=m.pick||0,coat=p.d.coat;
        if(shape&&!first)q.seen.set(shape,{dest,species,coat,pk,start:t0});
        if(q.frames.length<5000)q.frames.push({dest,species,coat,anim:p.anim,pk,start:t0,ms,
          worker:q.shapes.get(shape)||0,reused:first,third:P.isle.fpState()?.camD||0});
      }
    };
  };
  window.Worker=class TestWorker extends Worker{
    constructor(url,opts){
      super(url,opts);
      if(opts?.name!=='Desktopia fauna')return;
      if(observe)q.bind();
      const row=this.qa={id:q.batches.length+1,start:performance.now(),received:0};
      q.batches.push(row);q.live++;
      this.addEventListener('message',({data:{model,started}})=>{
        if(started){row.accepted=performance.now()-row.start;return;}
        q.shapes.set(model.t||model,row.id);
        if(model.actor)q.shapes.set(model.actor,row.id);
        row.received++;row.first??=performance.now()-row.start;row.last=performance.now()-row.start;
      });
      this.addEventListener('error',e=>q.errors.push(e.message));
    }
    postMessage(message,...args){
      if(this.qa){
        const {actors,assets,jobs}=message;
        Object.assign(this.qa,{species:actors.map(a=>a.species),assets:assets.map(a=>a.name),sent:jobs.length});
      }
      return super.postMessage(message,...args);
    }
    terminate(){
      if(this.qa){this.qa.ended=performance.now()-this.qa.start;q.live--;}
      return super.terminate();
    }
  };
}
function driver(){
  const g=PP.g3;
  if(!g.init())throw Error('WebGL2 未就绪');
  const gl=g.canvas().getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
  return gl.getParameter(info?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
}

async function models(page){
  const evaluate=async warm=>page.evaluate(async warm=>{
    const P=PP,F=P.PET3DM,g=P.g3,q=window.faunaQA;
    P.noWarm=true;
    Object.assign(P.G.save.settings,{pet3d:true,fpMouse:false,islePix:false});
    P.setView('isle');P.isle.sync();F.releaseWarm();
    P.noWarm=false;
    const gl=g.canvas().getContext('webgl2'),batch=g.actorBatch();
    const first=['deer/fawn','deer/buck','tiger','cow','yak','sheep','cat','dragon','hamster','albatross','seal','octopus'];
    const ids=[...first,...Object.keys(F.SP).filter(k=>k!=='deer'&&!first.includes(k))];
    const ground=(x,y)=>2.2+.052*x-.036*y+.093*Math.sin(.33*x)*Math.cos(.372*y);
    const rows=[],images={},w=336,h=240;
    const cv=document.createElement('canvas'),ctx=cv.getContext('2d',{willReadFrequently:true});
    cv.width=w;cv.height=h;
    const panel=document.createElement('canvas'),sheet=panel.getContext('2d');
    panel.width=3*w;panel.height=h;
    let upload;
    for(const [i,id] of ids.entries()){
      const [species,key]=id.split('/'),coat=key||P.SPECIES[species].coats[0],aqua=F.SP[species].aqua;
      const p=P.Pet.create(species,coat,'临时伙伴',{shiny:false});p.d.lop=false;
      Object.assign(p,{t:0,anim:'walk',blinking:0,wild:true,iw:{d:0},groundAt:ground});
      const height=P.HOME_PETS.height(p),row={id,species,coat,images:[]};
      if(warm){
        const start=performance.now(),work=F.warm(p,null);
        row.enqueue=performance.now()-start;
        if(!await work)throw Error(id+' 后台建模失败 '+q.errors.join(' '));
        row.background=performance.now()-start;
        row.firstMessage=q.batches.at(-1).first;
      }
      let seen=null,signal=0;
      const m=new g.Mesh();
      m.capturePet=(t,v,n,pk)=>{
        seen=t;signal+=v[0]+v[t.P.length-1]+n[0]+n[t.P.length-1]+pk;
        return true;
      };
      const where=()=>q.shapes.get(seen||(aqua&&P.AQUA.avatar(aqua,coat,false)))||0;
      const draw=j=>{
        const d=j*.006,u=22.12+d,v=18.643;
        p.iw.d=d;p.t=(j%41)/54;m.feet=[];m.p.length=m.c.length=m.n.length=m.m.length=m.w.length=0;
        F.put(m,p,u,v,ground(u,v),.031*j,height);
      };
      // 与 pose-cost 一致，计时止于真实姿势计算和提交入口。另测屏幕结果。
      const begin=performance.now();
      draw(0);
      row.firstDraw=performance.now()-begin;
      row.worker=where();
      if(!!row.worker!==warm)throw Error(id+' 首帧模型来源不符');
      for(let j=1;j<=45;j++)draw(j);
      if(!Number.isFinite(signal)||!seen)throw Error(id+' 没有有效的共边网格');
      const samples=[];
      for(let r=0;r<11;r++){
        const t=performance.now();
        for(let j=0;j<16;j++)draw(r*16+j);
        samples.push((performance.now()-t)/16);
      }
      row.steady=samples.sort((a,b)=>a-b)[5];
      const keep=warm&&['deer/buck','tiger','cat','yak','rabbit','hedgehog','albatross','octopus','frog','turtle','shark','crab','gardeneel'].includes(id);
      if(keep){sheet.fillStyle='#e5ebe4';sheet.fillRect(0,0,panel.width,panel.height);}
      for(const [j,anim] of ['idle','walk','idle'].entries()){
        const blink=j===2;
        const at=blink&&aqua?1.67-(species.charCodeAt(0)*.19+coat.length*.38)%1.18:.46+j*.33;
        Object.assign(p,{anim,t:at,blinking:blink?.063:0,groundAt:null});
        const dm=new g.Mesh(),capture=batch.begin(),pk=200+3*i+j;
        seen=null;
        let positions;
        dm.capturePet=function(t,a,b,k){seen=t;positions=a.subarray(0,t.P.length);return capture.call(this,t,a,b,k);};
        dm.pk(pk);F.put(dm,p,0,0,0,.09+j*.78,5);dm.pk(0);
        if(!!where()!==warm)throw Error(id+' '+j+' 姿势来源不符');
        const pos=positions||dm.p;
        if(!pos.length)throw Error(id+' 空模型');
        let xl=Infinity,xh=-Infinity,yl=Infinity,yh=-Infinity;
        for(let a=0;a<pos.length;a+=3){
          const u=pos[a],v=pos[a+1],z=pos[a+2],x=2*(u-v),y=(u+v)*.32-z*1.34;
          xl=Math.min(xl,x);xh=Math.max(xh,x);yl=Math.min(yl,y);yh=Math.max(yh,y);
        }
        const k=.88*Math.min(w/(xh-xl),h/(yh-yl));
        const o={w,h,k,ox:w*.5/k-(xl+xh)*.5,oy:h*.5/k-(yl+yh)*.5,camC:[0,0],center:[0,0,2.5],radius:18,yaw:0,pitch:[.32,1.34],
          sun:[.55,-.32,.8],sunCol:[.78,.74,.66],sky:[.65,.68,.75],gnd:[.48,.44,.42],day:1,time:21,vox:false,msaa:blink};
        upload=g.upload(dm,upload,true);
        ctx.clearRect(0,0,w,h);ctx.drawImage(g.draw([upload],o),0,0);
        if(keep)sheet.drawImage(cv,w*j,0);
        const rgba=ctx.getImageData(0,0,w,h).data;
        let hit,best=Infinity,visible=0;
        for(let n=0;n<rgba.length;n+=4)if(rgba[n+3]>200){
          const x=(n/4)%w,y=Math.floor(n/4/w),d=Math.abs(x-w/2)+Math.abs(y-h*.54);
          visible++;if(d<best){best=d;hit=[x,y];}
        }
        if(visible<180||g.draw([upload],{...o,pickAt:hit})!==pk)throw Error(id+' 拾取像素错误');
        if(gl.isContextLost()||gl.getError())throw Error(id+' WebGL 出错');
        const digest=await crypto.subtle.digest('SHA-256',rgba);
        const sha256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
        row.images.push({anim,blink,indexed:!!upload.actors?.length,pk,visible,sha256});
      }
      if(keep)images[id.replace('/','-')]=panel.toDataURL().split(',')[1];
      rows.push(row);
    }
    g.release(upload);F.releaseWarm();
    if(q.errors.length||q.live)throw Error('线程异常 '+q.errors.join(' '));
    return {rows,images,batches:q.batches};
  },warm);
  const direct=await evaluate(false);
  write('direct',direct.rows);
  await page.reload();await page.waitForFunction(()=>window.PP?.started);
  const renderer=await page.evaluate(driver);
  const prepared=await evaluate(true);
  write('prepared',prepared.rows);write('batches',prepared.batches);
  for(const [id,image] of Object.entries(prepared.images))png('look-'+id,image);
  assert.equal(direct.rows.length,46);assert.equal(prepared.rows.length,46);
  const check=(rows,key)=>distribution(rows.map(r=>r[key]));
  for(const [i,row] of direct.rows.entries()){
    assert.equal(row.id,prepared.rows[i].id);
    assert.deepEqual(row.images,prepared.rows[i].images,row.id+' 单帧颜色或拾取发生变化');
  }
  const groups={};
  for(const [name,filter] of Object.entries({sample:(_,i)=>i<12,all:()=>true,water:r=>['frog','turtle','shark','crab','gardeneel'].includes(r.species)})){
    const a=direct.rows.filter(filter),b=prepared.rows.filter(filter);
    groups[name]={count:a.length,direct:check(a,'firstDraw'),prepared:check(b,'firstDraw'),enqueue:check(b,'enqueue'),
      firstMessage:check(b,'firstMessage'),background:check(b,'background'),steady:check(b,'steady')};
  }
  const frames=prepared.rows.flatMap(x=>x.images);
  return {renderer,groups,species:new Set(prepared.rows.map(x=>x.species)).size,frames:frames.length,
    indexed:frames.filter(x=>x.indexed).length,identical:true,pixels:frames.length*336*240,picks:frames.length*2};
}

async function routes(page){
  const ids=places==='*'?await page.evaluate(()=>PP.DEST.LIST):places.split(',');
  const replay=async active=>{
    const phase=active?'warm':'direct';
    await page.evaluate(active=>{
      const P=window.PP,I=P.isle;
      window.faunaQA.bind();
      if(!active)P.PET3DM.warm=()=>Promise.resolve(false);
      const env=P.env.get();
      P.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
      P.season=()=>'summer';
      Object.assign(P.G.save.settings,{fpFull:true,fpKeysHide:true,fpMouse:false,pet3d:true,fpDist:8,islePix:false});
      P.setView('isle');I.sync();I.fpStart();
    },active);
    const rows=[];
    for(const id of ids){
      const group=await page.evaluate(id=>{
        const group=PP.ROUTES.groupOf(id);
        if(group<0)throw Error('没有这条路线 '+id);
        return group;
      },id);
      await page.keyboard.press('g');
      if(!await page.locator('.routebook').count())throw Error(id+' 未打开 G 旅行手册');
      await page.locator('.routebook [data-group="'+group+'"]').click();
      await page.locator('.routebook [data-dest="'+id+'"]').click();
      await page.evaluate(()=>{window.faunaQA.frames.length=0;window.faunaQA.depart=performance.now();});
      // 按真实按钮直接前往，不额外等待动物线程或人为推进时钟。
      await page.locator('.routebook [data-cmd="go"]').click();
      await page.waitForFunction(id=>{
        const I=PP.isle,f=I.fpState(),q=window.faunaQA;
        if(f?._herr)throw Error(String(f._herr));
        return I.dest()===id&&PP.DEST.wildPositions(id).every(a=>q.frames.some(r=>r.dest===id&&r.pk===a.pk));
      },id,{polling:50,timeout:90000});
      const row=await page.evaluate(id=>{
        const q=window.faunaQA,group=PP.DEST.wildPositions(id);
        const frames=group.map(a=>q.frames.find(r=>r.dest===id&&r.pk===a.pk));
        if(frames.some((r,i)=>r.species!==group[i].species))throw Error(id+' 居民不符');
        return {id,frames,totalDraw:frames.reduce((s,r)=>s+r.ms,0),enter:frames[0].start-q.depart};
      },id);
      rows.push(row);
      console.error('PLAYTEST',phase,id,'居民',row.frames.map(r=>r.species+' '+r.ms.toFixed(2)+'ms #'+r.worker).join(' / '));
      if(active)await page.screenshot({path:path.join(out,'route-'+id+'.png')});
      write('routes-'+phase,rows);
    }
    const stats=await page.evaluate(()=>{
      PP.setView('top');
      const {batches,live,errors}=window.faunaQA;
      return {batches,live,errors,isle:!!PP.G.isle};
    });
    write('routes-'+phase+'-workers',stats);
    assert.equal(stats.live,0);assert.equal(stats.isle,false);assert.deepEqual(stats.errors,[]);
    return rows;
  };
  const direct=await replay(false);
  await page.reload();await page.waitForFunction(()=>window.PP?.started);
  const prepared=await replay(true);
  // 例如城里橘猫会用同造型主角正在绘制的对象。这种情况必须证明确实重用了对象。
  const frames=prepared.flatMap(r=>r.frames),fromWorker=frames.filter(r=>r.worker).length;
  const cached=frames.filter(r=>!r.worker&&r.reused),late=frames.filter(r=>!r.worker&&!r.reused);
  const summary={places:ids.length,actors:frames.length,fromWorker,cached,late,
    direct:distribution(direct.map(r=>r.totalDraw)),prepared:distribution(prepared.map(r=>r.totalDraw))};
  write('route-summary',summary);
  assert.equal(late.length,0,'有居民在后台准备前已开始绘制，见 route-summary.json');
  return summary;
}

async function startup(page,away=false){
  const seed=await page.evaluate(()=>JSON.parse(localStorage.getItem('pixelpets.save.v1')));
  const rows=[],label=away?'resume':'startup';
  const cases=away?[['cat','jungle'],['dragon','pasture'],['crab','metro']]:[['yak'],['hedgehog'],['octopus'],['shark']];
  const order=away?[true]:process.env.DESKTOPIA_WARM_FIRST==='1'?[true,false]:[false,true];
  for(const [species,dest=null] of cases)for(const active of order){
    const id='qa-start-'+species;
    const coat=await page.evaluate(k=>PP.SPECIES[k].coats[0],species);
    const data={v:1,savedAt:Date.now(),flags:{welcomed:1,onboard:9},
      settings:{...seed.settings,mode:'mini',isle:true,taskbar:false,pet3d:true,mainId:id,miniMain:id,dest},
      pets:[{...seed.pets.find(p=>p.id==='qa-cat'),id,species,coat,name:'临时伙伴',shiny:false,lop:false}]};
    const test=await page.context().browser().newPage({viewport:page.viewportSize()}),errors=[];
    test.on('pageerror',e=>errors.push(e.message));
    test.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    try{
      await test.addInitScript(instrument,{observe:true});
      await test.addInitScript(active=>window.addEventListener('DOMContentLoaded',()=>{
        const q=window.faunaQA,prime=PP.isle.primeView;
        q.bind();
        if(prime)PP.isle.primeView=function(...args){
          q.start=performance.now();
          try{return prime.apply(this,args);}
          finally{q.end=performance.now();}
        };
        if(!active)PP.PET3DM.startWarm=PP.PET3DM.warm=()=>Promise.resolve(false);
      }),active);
      await test.addInitScript(data=>localStorage.setItem('pixelpets.save.v1',JSON.stringify(data)),data);
      await test.goto(page.url());
      await test.waitForFunction(()=>window.PP?.started&&!!PP.G.isle,null,{timeout:15000});
      const state=await test.evaluate(()=>({species:PP.mainPet()?.d.species,isle:!!PP.G.isle,workers:window.faunaQA.batches.length,dest:PP.isle.dest()}));
      assert.equal(state.species,species);assert.equal(state.isle,true);assert.equal(!!state.workers,active,'启动时动物线程状态不匹配');
      assert.equal(state.dest,dest);
      const group=dest?await test.evaluate(id=>PP.DEST.wildPositions(id).map(({species,pk})=>({species,pk})),dest):[{species,pk:0}];
      await test.waitForFunction(group=>group.every(({species,pk})=>window.faunaQA.frames.filter(f=>f.species===species&&f.pk===pk).length>=10),group,{timeout:45000});
      const row=await test.evaluate(({species,group})=>{
        const {frames,batches,errors}=window.faunaQA;
        const body=group.map(({species,pk})=>frames.filter(f=>f.species===species&&f.pk===pk).slice(0,10));
        return {species,batches,errors,first:body[0][0],actors:body.map(x=>x[0]),frames:body.flat(),
          staticScene:[window.faunaQA.start,window.faunaQA.end]};
      },{species,group});
      if(active)await test.screenshot({path:path.join(out,'boot-'+(dest||species)+'.png')});
      const released=await test.evaluate(()=>{PP.setView('top');return !window.faunaQA.live&&!PP.G.isle;});
      rows.push({...row,active,released,errors:[...row.errors,...errors]});
      console.error('PLAYTEST',dest||species,active?'warm':'direct','首帧',row.first.start.toFixed(2),row.actors.map(f=>f.species+' '+f.ms.toFixed(2)+'ms #'+f.worker).join(' / '));
      write(label,rows);
      assert.ok(released);assert.deepEqual([...row.errors,...errors],[]);
    }finally{await test.close();}
  }
  const late=rows.flatMap(r=>r.actors.filter(a=>r.active!==!!a.worker));
  assert.equal(late.length,0,'启动首帧未命中 '+late.map(r=>r.species).join(','));
  return {count:rows.length,firstFrames:rows.flatMap(r=>r.actors),released:true};
}
async function fallback(page){
  const results=await page.evaluate(async ()=>{
    const P=PP,F=P.PET3DM,g=P.g3,q=window.faunaQA,s=P.G.save.settings;
    P.noWarm=true;Object.assign(s,{pet3d:true,fpMouse:false,islePix:false});
    P.setView('isle');P.isle.sync();F.releaseWarm();P.noWarm=false;
    const pet=species=>{
      const p=P.Pet.create(species,P.SPECIES[species].coats[0],'临时伙伴',{shiny:false});
      Object.assign(p,{t:.47,anim:'walk',blinking:0,wild:true,iw:{d:.5}});p.d.lop=false;return p;
    };
    const yak=pet('yak'),frog=pet('frog');
    const check=(ok,label)=>{if(!ok)throw Error(label);};
    const batch=g.actorBatch(),gl=g.canvas().getContext('webgl2');
    let upload;
    const read=p=>{
      const m=new g.Mesh(),capture=batch.begin();
      let shape;
      m.capturePet=function(t,...args){shape=t;return capture.call(this,t,...args);};
      m.pk(240);F.put(m,p,0,0,0,.82,5);m.pk(0);
      check(shape,'没有可绘制的角色模型 '+p.d.species);
      const w=336,h=240,k=32;
      const o={w,h,k,ox:w*.5/k,oy:h*.5/k+3.5,camC:[0,0],center:[0,0,2.5],radius:18,yaw:0,pitch:[.32,1.34],
        sun:[.55,-.32,.8],sunCol:[.78,.74,.66],sky:[.65,.68,.75],gnd:[.48,.44,.42],day:1,time:21,vox:false};
      upload=g.upload(m,upload,true);
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(g.draw([upload],o),0,0);
      const rgba=ctx.getImageData(0,0,w,h).data;
      let visible=0;
      for(let i=3;i<rgba.length;i+=4)if(rgba[i])visible++;
      check(visible>300&&!gl.isContextLost()&&!gl.getError(),'画面为空或 GL 错误');
      const digest=crypto.subtle.digest('SHA-256',rgba).then(bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join(''));
      return {shape,digest,visible};
    };
    const direct=read(yak),reference=await direct.digest;
    const original=window.Worker,timeout=window.setTimeout,create=URL.createObjectURL,revoke=URL.revokeObjectURL;
    const trials=[];
    // 在实际页面注入故障。构造、消息、超时只作用于当前任务，其他工作线程保持浏览器原状。
    for(const fault of ['no-worker','no-blob-url','disabled','2d','constructor','post','runtime','message','order','empty','timeout','silent']){
      F.releaseWarm();
      const urls=new Set();
      let created=0,alive=0,prevented=0,blocked=false,elapsed;
      try{
        URL.createObjectURL=fault==='no-blob-url'?undefined:function(blob){
          const url=create.call(this,blob);urls.add(url);return url;
        };
        URL.revokeObjectURL=function(url){urls.delete(url);return revoke.call(this,url);};
        P.noWarm=fault==='disabled';s.pet3d=fault!=='2d';
        if(fault==='timeout')window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===15000?5:ms,...args);
        window.Worker=fault==='no-worker'?undefined:class {
          constructor(url,options){
            if(options?.name!=='Desktopia fauna')return new original(url,options);
            created++;
            if(fault==='constructor')throw Error('模拟 Worker 构造受阻');
            alive++;
          }
          postMessage(){
            if(fault==='post')throw Error('模拟发送失败');
            queueMicrotask(()=>{
              const event={preventDefault(){prevented++;}};
              if(fault==='runtime')this.onerror(event);
              if(fault==='message')this.onmessageerror(event);
              if(fault==='order'||fault==='empty')this.onmessage({data:{index:fault==='order'?1:0}});
            });
          }
          terminate(){alive--;}
        };
        const before=performance.now();
        check(!await F.startWarm(yak,null),fault+' 错误地返回成功');
        elapsed=performance.now()-before;
        if(fault==='silent'){
          check(alive===1&&elapsed<5000,'无响应线程阻塞了启动');
          F.releaseWarm();
        }else if(created){
          check(!await F.warm(yak,null)&&created===1,fault+' 连续重复发起失败任务');
          blocked=true;
        }
        check(!alive&&!urls.size&&!q.live,fault+' 残留线程或 URL');
      }finally{
        window.Worker=original;window.setTimeout=timeout;URL.createObjectURL=create;URL.revokeObjectURL=revoke;
        P.noWarm=false;s.pet3d=true;
      }
      const first=read(yak);
      check(!q.shapes.has(first.shape)&&await first.digest===reference,fault+' 回退画面不一致');
      trials.push({fault,created,alive,urls:urls.size,blocked,prevented,elapsed,visible:first.visible});
    }
    const race=[];
    for(const p of [yak,frog]){
      F.releaseWarm();
      const work=F.warm(p,null),first=read(p);
      check(await work,'抢先显示时 Worker 未完成');
      const last=read(p),hash=await last.digest;
      check(!q.shapes.has(first.shape)&&first.shape===last.shape&&await first.digest===hash,'迟到网格替换了同步结果');
      race.push({species:p.d.species,sha256:hash,visible:last.visible});
    }
    F.releaseWarm();
    const first=F.warm(yak,'forest'),dup=F.warm(yak,'forest');
    check(first===dup,'没有合并重复预选');
    s.pet3d=false;
    const next=F.warm(frog,'pasture');
    check(!await first&&await next,'连选或关闭 3D 未成功');
    const received=q.batches.at(-1).species,residents=P.DEST.wildPositions('pasture').map(x=>x.species);
    check(JSON.stringify(residents)===JSON.stringify(received),'关闭伙伴 3D 后加载了错误的模型');
    s.pet3d=true;
    const last=F.warm(yak,'jungle');
    check(q.live===1,'等待结束前缺少线程');
    P.setView('top');
    check(!await last&&!q.live&&!P.G.isle&&!await F.warm(yak,null),'退出浮岛后仍然预热');
    g.release(upload);
    return {reference,visible:direct.visible,trials,race,received,batches:q.batches,live:q.live,errors:q.errors};
  });
  write('fallback',results);
  assert.equal(results.live,0);assert.deepEqual(results.errors,[]);
  return {injected:results.trials.length,races:results.race.length,residents:results.received,live:results.live};
}
async function main(){
  for(const test of mode==='all'?['models','routes','startup','resume','fallback']:[mode]){
    await runPlaytest(async page=>{
      const renderer=await page.evaluate(driver);
      if(process.env.DESKTOPIA_GPU==='1'&&/swiftshader|software|warp|llvmpipe|basic render/i.test(renderer))throw Error(renderer);
      const result=await ({models,routes,startup,resume:p=>startup(p,true),fallback})[test](page);
      write('summary-'+test,{renderer,result});
      return {renderer,test,result};
    },{viewport:{width:1100,height:720},async setup(page){
      page.setDefaultTimeout(120000);
      await page.addInitScript(instrument,{freeze:test!=='routes',observe:test==='routes'});
    }});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
