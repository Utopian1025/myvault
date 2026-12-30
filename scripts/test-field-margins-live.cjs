// node scripts/test-field-margins-live.cjs OUT lake [1|2] [--walk] [--reload] [--both] [--reserve] [--desk] [--hydro] [--sluice] [--reeds] [--turn] [--leaf-turn] [--routes=0,1,2,1] [--pier] [--cross] [--rain=0.78] [--stage] [--species=cat] [--acts=0,1,4] [--size=936x692]
// 一个短进程只带一处实景。--walk 使用图册的正式引路和 E 键，从空手开始。
// 未带 --walk 的同机位审图批次通过真正的材料交接入口搭好两轮现场，不用于证明动线。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,id,bank='1']=process.argv.slice(2);
const flag=key=>process.argv.includes('--'+key);
if(!out||!['lake','sea','jungle','savanna'].includes(id)||![1,2].includes(+bank))throw Error('需要证据目录、地点、岸号');
fs.mkdirSync(out,{recursive:true});
const arg=key=>process.argv.find(v=>v.startsWith('--'+key+'='))?.slice(key.length+3);
const who=arg('species')||'cat';
const poses=(arg('acts')||(flag('reeds')?'0,1':'')).split(',').filter(Boolean).map(Number);
const size=(arg('size')||'936x692').split('x').map(Number);
const report={id,who,size,bank:+bank,walk:flag('walk'),views:[],acts:[],clocks:[],reloaded:false};
const opts={persistOnReload:true,viewport:{width:size[0],height:size[1]},async setup(page){
  page.setDefaultTimeout(94000);
  await page.addInitScript(()=>{
    let seed=0x519ad;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    window.requestAnimationFrame=()=>0;
    const D=Date;
    let now=Number(sessionStorage.fieldTime)||+new D(2026,6,18,11,33);
    window.shiftFieldHours=h=>{now+=h*36e5;sessionStorage.fieldTime=String(now);};
    window.Date=class extends D{
      constructor(...args){super(...(args.length?args:[now]));}
      static now(){return now;}
    };
  });
}};
const write=()=>fs.writeFileSync(path.join(out,'field.json'),JSON.stringify(report,null,2));
async function run(page){
  // 浏览器底栏预留的透明行在 JPEG 中原先是白色。只有整行透明才按实测可见边界截取，同时保留未截取的全窗。
  const shot=name=>page.screenshot({path:path.join(out,name+'.jpg'),quality:96,timeout:19000,
    ...(flag('stage')&&!report.reloaded&&!name.endsWith('window')&&report.boot?.bounds?{clip:report.boot.bounds}:{})});
  try{
    if(poses.length)await page.exposeFunction('marginShot',name=>{
      assert(/^[a-z0-9-]+$/.test(name));
      return shot(name).then(()=>true);
    });
    report.boot=await page.evaluate(async({id,who,rain})=>{
      const P=PP,F=P.FIELDWORK,I=P.isle,D=I.fpDebug;
      if(!P.g3.init())throw Error('缺少图形设备');
      Object.assign(P.G.save.settings,{quiet:true,sound:false,fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,
        isleBg:true,fpQ:'fine',islePix:false,fpAdaptive:false,fpFov:78,worldHigh:false});
      P.worldTime.flush();
      if(Number.isFinite(rain)){
        const sky=P.env.get();P.env.get=()=>({...sky,fx:{...sky.fx,rain,storm:false,snow:0}});
      }
      P.setView('isle');I.sync();I.fpStart();
      if(P.HORIZON)await P.HORIZON.prepare(id).ready;
      I.travel(id);const f=I.fpState();D.rebuild();
      if(f.p.d.species!==who){
        const p=P.Pet.create(who,P.SPECIES[who].coats[0],who);
        Object.assign(p.d,{id:'shore-'+who,wild:false,ownHome:'castle'});
        P.addPet(p);const S=P.G.save.settings;S.mainId=p.d.id;if(S.mode==='mini')S.miniMain=p.d.id;
        P.syncPets();I.fpRetarget();
        if(f.p!==p)throw Error('切换物种未生效 '+who);
      }
      f.keys.clear();f.auto=null;f.mx=f.my=null;
      for(let i=0;i<23;i++)D.tick(1/30);
      const gl=P.g3.canvas().getContext('webgl2'),c=document.getElementById('stage');
      c.width=P.G.W;c.height=P.G.H;const ctx=c.getContext('2d');
      function frame(){
        Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),fade:0});
        ctx.clearRect(0,0,c.width,c.height);I.renderBack(ctx);I.renderFront(ctx);
        if(f._herr||f._err||gl.isContextLost()||gl.getError())throw Error(f._herr||f._err||'图形错误');
      }
      const aim=async()=>{
        f.aim=null;f.waitPick=null;P.g3.cancelHover();frame();
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        await new Promise(r=>setTimeout(r,29));frame();
      };
      function walk(i,record){
        f.crouch=f.crouchT=false;P.G.save.settings.fpFov=78;
        const site=F.sites(id)[i],dx=Math.hypot(f.q.u-site.x,f.q.v-site.y);
        if(dx>.011&&!I.journalGo(id,site.pk))throw Error(id+' '+i+' 图册拒绝出发');
        let steps=0;
        for(;steps<3900&&(f.auto||f.mapGoal);steps++){
          D.tick(1/30);
          const {u,v,z}=f.q,body=D.bodyHits(u,v,z+.097,7.68);
          if(record){
            const g=D.surf(u,v,z+1.25);
            record.push({u,v,z,step:steps,g:g.z,body,air:!!f.air,swim:!!f.swim});
          }
          if(f.swim||f.air||body){
            const shelf=[];
            for(let j=-2;j<=2;j++){
              const row=[];
              for(let k=-2;k<=2;k++){
                const x=u+k*.25,y=v+j*.25;
                row.push([D.surf(x,y,z+1.25).z,PP.DEST.walkZ(id,x,y)]);
              }
              shelf.push(row);
            }
            const issue={i,u,v,z,body,air:!!f.air,swim:!!f.swim,steps,vz:f.vz,why:D.why(u,v,z),shelf};
            throw Error(id+' 途中被挡 '+JSON.stringify(issue,(_,x)=>typeof x==='number'?+x.toFixed(5):x));
          }
        }
        if(f.auto||f.mapGoal||Math.hypot(f.q.u-site.x,f.q.v-site.y)>.037)throw Error(id+' 未到 '+i+' '+JSON.stringify(f.q));
        return steps;
      }
      const state=()=>F.state(id);
      const snap=()=>{
        const w=P.BIOME.get(id),e=F.ecology(id);
        return {hour:new Date().getHours(),spot:state().rev,round:state().round,since:state().done,form:state().form,
          offer:F.revisit(id)?.story,action:F.action(F.sites(id)[1]),rate:F.fishingRate(id),
          balance:P.WATERSHED.balance(P.BIOME.world()),live:e.margin||null,
          water:['pool','root','fry','weeds','shoal','air','rain','flow'].map(k=>[k,w[k]])};
      };
      const settle=i=>{
        const s=state(),site=F.sites(id)[i],action=F.action(site,s);
        const r=F.use(site,s.rev,f.p,1,F.ecology(id));
        if(!r?.changed||state().rev!==s.rev+1)throw Error(id+' 校样工序不通 '+JSON.stringify([r,s]));
        return {i,action,mode:'fixture',text:r.text};
      };
      window.marginQA={I,D,f,F,id,aim,frame,walk,state,snap,settle};
      await aim();
      if(!await P.g3.fullWorld()||P.g3.worldStage()!=='full')throw Error('缺完整材质');
      await aim();
      if(state().rev||I.dest()!==id)throw Error('校样不是从空工位起步');
      let lines=0;
      const bytes=ctx.getImageData(0,c.height-56,c.width,56).data;
      outer:for(let j=1;j<=56;j++){
        for(let x=0;x<c.width;x++)if(bytes[4*((56-j)*c.width+x)+3])break outer;
        lines++;
      }
      return {id,stage:P.g3.worldStage(),size:[c.width,c.height],bounds:{x:0,y:0,width:c.width,height:c.height-lines},
        rain:F.ecology(id)?.rain,seed:P.BIOME.world().seed,world:snap()};
    },{id,who,rain:arg('rain')==null?null:Number(arg('rain'))});
    if(flag('stage'))await shot('00-window');
    await shot('00-entry');
    if(flag('pier')){await require('./shorewalk-pier.cjs')(page,shot,report,write);return;}
    if(arg('routes')){
      // 只复核图册路线和整身净空，不执行工序。不得据此判断交接或生态。
      assert(!report.walk&&poses.length===0);
      report.route=[];
      for(const i of arg('routes').split(',').map(Number)){
        const route=await page.evaluate(async i=>{
          const {walk,aim,f}=marginQA,record=[];
          try{return {i,steps:walk(i,record),record}}
          catch(e){await aim();return {i,record,error:String(e.message)}}
        },i);
        report.route.push(route);write();
        if(route.error)throw Error(route.error);
      }
      console.log(report.route.map(r=>[r.i,r.steps]));
      return;
    }
    const now=()=>page.evaluate(()=>{const {F,id,state}=marginQA;const s=state();return {...s,next:F.guide(id,s)};});
    const approach=i=>page.evaluate(async i=>{
      const {f,F,D,id,aim,walk,state}=marginQA,site=F.sites(id)[i],r=state().rev;
      const steps=walk(i);await aim();
      const hot=D.hot();
      if(hot?.pk!==site.pk||D.fpRange(hot))throw Error('准星 '+JSON.stringify({i,hot:hot?.pk,want:site.pk,q:f.q,yaw:f.yaw,pitch:f.pitch}));
      const record={field:PP.econ.E().fieldwork?.[id]||null,margin:PP.BIOME.get(id).margin||null};
      return {i,pk:site.pk,steps,rev:r,name:site.nm,action:hot.label,record};
    },i);
    async function hand(i,n){
      if(!report.walk)return page.evaluate(i=>marginQA.settle(i),i);
      const info=await approach(i);
      if(n===0||!info.record.field?.count&&info.record.field?.care&&i){
        await page.keyboard.press('e');
        await page.evaluate(async info=>{
          const {f,D,aim,id}=marginQA,yaw=f.yaw;
          const snapshot=()=>JSON.stringify({field:PP.econ.E().fieldwork?.[id]||null,margin:PP.BIOME.get(id).margin||null});
          if(snapshot()!==JSON.stringify(info.record))throw Error('预演写档 '+JSON.stringify(info));
          if(!f.work)throw Error('取消前没有开始');
          f.yaw+=1.28;D.tick(1/30);f.yaw=yaw;await aim();
          if(f.work||snapshot()!==JSON.stringify(info.record))throw Error('取消改写工位或生态');
        },info);
        info.cancelled=true;
      }
      await page.keyboard.press('e');
      if(poses.includes(n)){
        // 同一时刻换到肩背和左右侧再回到自己的眼，不允许因换镜头而换一双手或多扣一次材料。
        const batch=await page.evaluate(async({n,rev,turn,leafTurn})=>{
          const {f,D,frame,state}=marginQA,w=f.work,S=PP.G.save.settings,stamps=[];
          const old=Object.getOwnPropertyDescriptor(performance,'now'),start=performance.now();
          if(!w)throw Error('芦苇动作没有开始');
          const view=(d=0,orbit=null)=>{S.fpDist=d;S.worldHigh=false;f.boom=0;f.camD=d;f.orbit=orbit;f._camT=f._cam=null;};
          const label=n===0?'take':n===1?'plant':'act'+n;
          try{
            for(const t of [.102,.319,.491,.561,w.hit,.591,.698,.822,.954]){
              // 跨过阈值的最小容差是一微秒，消除加上整段实际 uptime 再相减带来的舍入。
              const clock=start+w.dur*t+.001;
              Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
              w.t0=start;D.tick(1/30);
              if(state().rev!==rev+(t>=w.hit?1:0))throw Error('苇束交接结算时机 '+JSON.stringify([t,start,clock,w.hit,w.t0,state().rev,rev]));
              let a;
              const shoot=async(side,d,yaw=0)=>{
                view(d,yaw?{yaw:f.yaw+yaw,pitch:-.394}:null);frame();
                const b=PP.PROTAGONIST.report(f._hero),cam=D.cam();
                if(a!=null&&a!==b.signature)throw Error('换视角改变持物 '+side+' '+t);
                if(!d&&cam.eye.some((x,j)=>Math.abs(x-b.eye[j])>.00015))throw Error('眼位失配');
                a=b.signature;
                const name=label+'-'+Math.round(t*1000)+'-'+side;
                if(d&&(D.bodyHits(cam.eye[0],cam.eye[1],cam.eye[2]-.13,.294)||!cam.third))
                  throw Error('侧视落入实体或切回眼位 '+JSON.stringify([name,cam.eye,cam.third]));
                stamps.push({name,cam:cam.eye,grips:b.grips,gear:b.gear,signature:b.signature,aim:f.bankAim?.field});
                await marginShot(name);
              };
              await shoot('eye',0);await shoot('back',4);
              if(t===w.hit||t===.698){await shoot('left',4,-1.376);await shoot('right',4,1.414);}
              if(leafTurn&&t===w.hit){
                // 保持手、天气和动画时刻不动，穿过贴镜头的树冠。中帧必须与右肩原图同一角度。
                for(let k=-12;k<=12;k++)await shoot('sweep'+String(k+12).padStart(2,'0'),4,1.414+k*.026);
              }
              view();
            }
            Object.defineProperty(performance,'now',{configurable:true,value:()=>start+w.dur*1.07});
            D.tick(1/30);frame();
            if(f.work||state().rev!==rev+1)throw Error('完成时重复用料');
            await shootEnd();
            async function shootEnd(){
              view(4);await marginQA.aim();
              const focus=D.hot();
              if(focus?.pk!==w.site.pk||D.fpRange(focus))throw Error('收手后准星偏移 '+JSON.stringify([w.site.pk,focus?.pk]));
              await marginShot(label+'-end');
              if(turn){
                // 已经离开动作帧，真实转向输入松开工位的自动取景。不要手动清 bankAim，检查是否自行归还。
                const stamp=f.last,ang=f.yaw,wrap=x=>Math.atan2(Math.sin(x),Math.cos(x)),check={name:label+'-turn',edge:[],maxYaw:0,maxStep:0};
                let prev=D.cam();
                check.from=prev.eye.slice();
                const K=2.83/1.155;
                for(let j=1;j<=34;j++){
                  f.last=stamp+j*1000/60;
                  f.yaw=ang+(j/34)*.413;
                  const cam=D.cam(),[x,y,z]=cam.eye;
                  if(f.bankAim||!cam.third||D.bodyHits(x,y,z-.13,.294))
                    throw Error('主动转向时镜位未归还或穿物 '+label+' '+JSON.stringify([j,cam.eye,cam.third,f.bankAim?.field]));
                  const d=Math.hypot((x-prev.eye[0])*K,(y-prev.eye[1])*K,z-prev.eye[2]);
                  const a=Math.abs(wrap(cam.yaw-prev.yaw));
                  check.maxYaw=Math.max(check.maxYaw,a);check.maxStep=Math.max(check.maxStep,d);
                  check.edge.push([j,x,y,z,a,d]);prev=cam;
                }
                if(f._reedArc||state().rev!==rev+1)throw Error('主动接管后仍有工位对焦或重复扣料');
                stamps.push(check);
                f.yaw=ang;
              }
              view(0);
            }
            return {stamps,rev:state().rev,text:f.fieldHint?.text};
          }finally{
            if(old)Object.defineProperty(performance,'now',old);else delete performance.now;
          }
        },{n,rev:info.rev,turn:flag('turn'),leafTurn:flag('leaf-turn')});
        const {rev,text,stamps}=batch;
        return {...info,rev,text,stamps,mode:'E'};
      }
      if(flag('sluice')&&id==='lake'&&i===0&&n===4&&!flag('reserve')){
        await shot('04b-close');
        // 取水前、木闸提起、第一尾到槽口、第二尾落水、收闸。保留真实交接和手势时序。
        for(const phase of [.139,.263,.334,.391,.491,.559]){
          await page.evaluate(q=>{
            const {f,frame}=marginQA;
            f.work.t0=performance.now()-q*f.work.dur;
            frame();
          },phase);
          await shot('04c-sluice-'+Math.round(phase*1000));
        }
      }
      const result=await page.evaluate(before=>{
        const {D,f,state,frame}=marginQA,w=f.work;
        if(!w||w.k!=='field')throw Error('未开始 '+before.action);
        const step=d=>{w.t0=performance.now()-d*w.dur;D.tick(1/30);};
        step(.293);
        if(state().rev!==before.rev)throw Error('触物前先结算');
        step(w.hit+.01);frame();
        const rev=state().rev;
        if(rev!==before.rev+1||!w.changed)throw Error('触物未结算');
        step(1.04);
        if(f.work||state().rev!==rev)throw Error('动作尾帧重扣');
        return {rev,text:f.fieldHint?.text};
      },info);
      if(n===0||n===5||flag('reserve')&&n===4)await shot('hand-'+n);
      return {...info,...result,mode:'E'};
    }
    const view=async(i,name)=>{
      const pose=await page.evaluate(async i=>{
        const {f,F,D,id,state,walk,aim,frame,snap}=marginQA;
        const site=F.sites(id)[i],steps=walk(i);
        const asWater=Number.isFinite(site.wu);
        const goal=asWater?[site.wu,site.wv,PP.DEST.B[id].wl-.15]:
          [site.u,site.v,PP.DEST.surfZ(id,site.u,site.v)+(i===0?2.224:id==='savanna'?.86:1.417)];
        f.crouch=true;PP.G.save.settings.fpFov=asWater?51:58;
        for(let j=0;j<8;j++)D.tick(1/30);
        for(let j=0;j<3;j++){
          frame();
          const eye=f._cam.eye;
          f.yaw=Math.atan2(goal[1]-eye[1],goal[0]-eye[0]);
          f.pitch=Math.atan2(goal[2]-eye[2],(2.83/1.155)*Math.hypot(goal[0]-eye[0],goal[1]-eye[1]));
        }
        const basis=snap();
        await aim();
        if(JSON.stringify(snap())!==JSON.stringify(basis))throw Error('取景改写状态');
        return {steps,i,goal,eye:f._cam.eye,q:[f.q.u,f.q.v,f.q.z,f.yaw,f.pitch],at:basis};
      },i);
      await shot(name);report.views.push({name,...pose});write();
    };
    const shift=async h=>{
      const result=await page.evaluate(h=>{
        const {snap,state}=marginQA,before=state().rev;
        window.shiftFieldHours(h);PP.worldTime.flush();
        if(state().rev!==before)throw Error('时间跳过了手艺');
        return snap();
      },h);
      for(const v of Object.values(result.balance))assert(Math.abs(v)<1e-5);
      report.clocks.push(result);
    };
    if(flag('reserve')){
      // 合成低苗量，幼鱼转回现有塘底营养，不往账外删量。只用于看稀缺时保育与握持的替代分支。
      assert.equal(id,'lake');
      report.shortage=await page.evaluate(()=>{
        const {id,snap}=marginQA,w=PP.BIOME.get(id);
        w.siltFood+=w.fry;w.fry=0;return snap();
      });
    }
    let count=0;
    for(let round=0;round<2;round++){
      for(let j=0;j<32;j++){
        const s=await now();
        let i=s.next;
        if(round===1){
          if(!j)i=['lake','sea'].includes(id)?3-(+bank):0;
          if(j===1&&['jungle','savanna'].includes(id))i=+bank;
        }
        assert(Number.isInteger(i)&&i>=0);
        const action=await hand(i,count++);
        report.acts.push(action);write();
        // 在相同距离、固定 60 Hz 小幅回转时，约半格的突退已经非常明显。
        // 保留完整轨迹再断言，避免只知道镜头仍在第三人称，却漏掉收手后的第一帧。
        for(const shot of action.stamps||[])if(shot.edge){
          const first=shot.edge[0][5];
          assert(first<.69&&shot.maxStep<.93&&shot.maxYaw<.12,
            shot.name+' 收手镜头突然切换 '+JSON.stringify({first,move:shot.maxStep,turn:shot.maxYaw}));
        }
        if((await now()).done)break;
      }
      assert.equal((await now()).round,round+1);
      if(!round)await shift(24);
    }
    await shift(.001);
    await view(+bank,'01-new');
    await shift(24);
    await view(+bank,'02-next-day');
    await shift(72);
    await view(+bank,'03-later');
    if(flag('both'))await view(3-(+bank),'04-across');
    if(flag('hydro')){
      assert(['savanna','jungle'].includes(id));
      const dry=await page.evaluate(()=>{
        const {id,snap}=marginQA,s=PP.BIOME.get(id),before=snap();
        const key=id==='savanna'?'pool':'aquifer',hold=key==='pool'?'aquifer':'pool';
        marginQA.stow={key,hold,stock:s[key],other:s[hold]};
        s[hold]+=s[key];s[key]=0;
        return {before,after:snap()};
      });
      assert.equal(dry.after.live.storage,0);
      report.low=dry;
      await view(+bank,'09-dry-outlet');
      if(id==='savanna'){
        const stop=await approach(0);
        assert(stop.action.includes('窖水见底'),stop.action);
        await page.keyboard.press('e');
        const captured=await page.evaluate(()=>({busy:!!marginQA.f.work,rev:marginQA.state().rev}));
        assert(!captured.busy&&captured.rev===stop.rev);
        report.stop=stop;
      }
      await view(0,'10-dry-source');
      // 截流当刻与泥面蒸干是两种状态。后两张用于造型边界检查，只压低无量纲的湿润度，
      // 不改总水、养分和工序。还原后用相同钟点的整个现场对象查是否留下了副作用。
      if(flag('silt')){
        const old=dry.after.live.levels;
        assert.deepEqual(old,dry.before.live.levels,id+' 断水时现有湿度被瞬间清掉');
        for(const [amount,label] of [[.281,'10a-receding'],[0,'10b-silt']]){
          const check=await page.evaluate(value=>{
            const {id,snap}=marginQA,s=PP.BIOME.get(id);
            s.margin.left=value;s.margin.right=value;
            return snap();
          },amount);
          assert.deepEqual(check.water,dry.after.water);
          assert.deepEqual(check.live.levels,[0,amount,amount]);
          if(!amount)assert(!check.live.bird&&!check.live.flower);
          await view(+bank,label);
        }
        await view(3-(+bank),'10c-silt-across');
        await page.evaluate(before=>{
          const s=PP.BIOME.get(marginQA.id);
          s.margin.left=before[1];s.margin.right=before[2];
        },old);
      }
      const wake=await page.evaluate(()=>{
        const {id,snap,stow:c}=marginQA,s=PP.BIOME.get(id);
        s[c.key]=c.stock;s[c.hold]=c.other;
        return snap();
      });
      assert.deepEqual(wake,dry.before);
      await shift(24);
      await view(0,'11-restored-source');
      await view(+bank,'12-restored-outlet');
      await view(3-(+bank),'13-restored-across');
    }
    if(flag('reload')||flag('desk')){
      const record=await page.evaluate(()=>{
        const {id,state}=marginQA;
        PP.save.write();
        return {s:state().rev,parcel:JSON.stringify(PP.BIOME.get(id).margin||null)};
      });
      await page.reload({timeout:120000});
      await page.waitForFunction(()=>window.PP&&PP.started,null,{polling:50});
      const after=await page.evaluate(id=>({s:PP.FIELDWORK.state(id).rev,parcel:JSON.stringify(PP.BIOME.get(id).margin||null)}),id);
      assert.deepEqual(after,record);report.reloaded=true;
    }
    if(flag('desk'))report.desk=await desk(page,id,shot);
    return {id,bank,desk:report.desk?.throw,walk:report.walk,acts:report.acts.length,views:report.views.length,reloaded:report.reloaded};
  }catch(e){report.error=e.stack;await shot('failure').catch(()=>{});throw e;}
  finally{write();}
}
// 与 test-field-margins-live 的刚才同一份档。进入桌面风景，鼠标点真实水面和选饵按钮，
// 伙伴走到岸边后检查真正抛出的漂与实际鱼况倍率。只冻结动画时钟，不伪造点击目标或口粮。
async function desk(page,id,shot){
  const result=await page.evaluate(id=>{
    const P=PP,{G,scene:S,ANGLING:A}=P;
    if(window.petAPI)throw Error('只允许隔离档');
    const q=window.qFloat={t:performance.now()};
    Object.defineProperty(performance,'now',{configurable:true,value:()=>q.t});
    P.setView('band');
    Object.assign(G.save.settings,{sceneHidden:false,sceneZ:1.35,seasonFix:'summer',size:2});
    if(S.inside())S.leave();
    if(S.view()!==id){S.go(id);S.update(.45);}
    if(G.isle||S.view()!==id||!S.layout())throw Error('未到桌面水域');
    q.tick=(n=1,paint=true)=>{
      for(let j=0;j<n;j++){q.t+=1000/30;P.debug.update(1/30);}
      if(paint)P.debug.render();
    };
    q.tick(20);
    const p=P.mainPet();
    for(let i=0;i<190&&(p.inDoor||p.airborne||p.doorBusy());i++)q.tick(1,i%9===0);
    P.econ.give('bait_worm',2);
    q.audit=()=>{
      const e=P.econ.E();
      return {scene:S.view(),bait:e.bag.bait_worm||0,fish:Object.values(e.dex||{}).reduce((s,r)=>s+(r.n||0),0),
        shoal:P.BIOME.get(id).shoal,free:P.BIOME.get(id).freed,live:A.active()?.ph||null};
    };
    q.hit=()=>{
      const {L,g}=S.layout(),V=L.v,candidates=[];
      const valid=(x,y)=>S.hot(x,y)?.water?.scene===id&&!G.pets.some(p=>p.hit(x,y))&&
        !G.items.some(i=>!i.dead&&P.itemShown(i)&&i.hit(x,y))&&
        !document.elementFromPoint(x,y)?.closest('.orb-pop,.panel,.menu,.homepop,.hud,.cutbar,.guide,.sdock');
      const active=A.active();
      if(active&&valid(active.x,active.y))return [active.x,active.y];
      const hits=V.fishPixels;
      for(let r=0;r<hits.length;r+=Math.max(1,Math.floor(hits.length/630))){
        const i=hits[r],x=Math.floor(V.cx0+(i%V.cw+.5)*V.p),y=Math.floor(g.y0+(Math.floor(i/V.cw)+.5)*V.p);
        if(!valid(x,y))continue;
        const point=S.hot(x,y).water,where=P.FISHERY.place(id,{...point,desktop:true});
        if(where.closed||where.depth<1.32)continue;
        let spread=0;
        for(const d of [-5,5,-9,9])spread+=+!!S.waterAt(x+d,y)+ +!!S.waterAt(x,y+d);
        candidates.push([x,y,spread+Math.min(where.depth,4)/4]);
      }
      if(!candidates.length)throw Error('水面上没有实点');
      return candidates.sort((a,b)=>b[2]-a[2])[0].slice(0,2);
    };
    return {before:q.audit(),rate:P.FIELDWORK.fishingRate(id),screen:[G.W,G.H]};
  },id);
  const click=async()=>{
    const xy=await page.evaluate(()=>{qFloat.t+=605;return qFloat.hit();});
    await page.mouse.move(...xy);await page.evaluate(()=>PP.debug.render());await page.mouse.click(...xy);
    return xy;
  };
  result.water=await click();
  await shot('05-desk-bait');
  const button=await page.evaluate(()=>{
    const b=document.querySelector('.tidepick[data-desk] button[data-b="worm"]');
    if(!b||b.disabled)throw Error('没有选饵');
    b.scrollIntoView({block:'nearest'});
    const r=b.getBoundingClientRect();qFloat.t+=670;
    // 与隔离档使用同一噪声值，独立反算真实抛竿时延。选饵后才固定，避免改变场景布局。
    qFloat.original=Math.random;Math.random=()=>.375;
    return [r.left+r.width/2,r.top+r.height/2];
  });
  await page.mouse.click(...button);
  result.throw=await page.evaluate(id=>{
    const P=PP,A=P.ANGLING,q=qFloat;
    let n=0;
    while(n++<550&&A.active()?.ph==='walk')q.tick(1,n%5===0);
    const f=A.active();Math.random=q.original;
    if(!f?.sp||!f.desktop||f.ph!=='fly')throw Error('未到岸或未能抛竿 '+JSON.stringify(q.audit()));
    const p=P.mainPet(),[lo,hi]=P.FISHDEX.BITE[f.sp.id]||[4,10];
    const scale=(lo+(hi-lo)*.375)*490*P.BIOME.fishing(id,f.sp).wait;
    q.t+=850;P.debug.render();
    return {n,id:f.sp.id,lag:f.come-f.t0-600,rate:(f.come-f.t0-600)/scale,u:f.u,v:f.v,
      bank:[f.shoreX,f.shoreY],petDistance:Math.hypot(p.x-f.shoreX,p.y-f.shoreY)};
  },id);
  await shot('06-desk-cast');
  assert(result.throw.petDistance<=2);
  assert(Math.abs(result.throw.rate-result.rate)<1e-7,JSON.stringify(result));
  result.phases=await page.evaluate(()=>{
    const q=qFloat,f=PP.ANGLING.active(),stages=[f.ph];
    for(let i=0;i<24&&f.ph!=='bite';i++){
      const t={fly:f.t0+600,wait:f.come,come:f.arrive,nibble:f.probe}[f.ph];
      if(!Number.isFinite(t))throw Error('时序丢失 '+f.ph);
      q.t=Math.max(q.t+1,t+1);PP.debug.render();stages.push(f.ph);
    }
    return stages;
  });
  assert.equal(result.phases.at(-1),'bite');
  await shot('07-desk-bite');
  await click();
  result.after=await page.evaluate(()=>{qFloat.tick();return qFloat.audit();});
  await shot('08-desk-land');
  assert(!result.after.live&&result.after.bait===result.before.bait-1&&result.after.fish===result.before.fish+1,
    '收竿要且只消耗一份饵、登记一条鱼');
  return result;
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
