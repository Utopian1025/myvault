// 逐帧穿过真实门槛，在通路、门前和室内驻足；不改变网格、遮挡、居民和交互站位。
// 森林的林窑仅支持 forest + stall。加 --burn 时，额外在相同站位取四种库存的外观，实账另跑 test-port-kiln.cjs。
// node scripts/test-country-threshold.cjs 目录 farm,garden,orchard,pasture,coffee,brook 宽度 day|snow|rain|dusk|night [short|stall|demo|drive|roster|fields|all|shots|film] [主角]
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir='../Desktopia-evidence/B9/country/walk',worlds='farm,garden,orchard,pasture,coffee,brook',px='1056',sky='day',mode='full']=process.argv.slice(2);
const [width,shotHeight]=px.split('x').map(Number),height=(shotHeight||Math.round(width*.57))+44;
const species=process.argv[7];
const out=path.resolve(dir);
fs.mkdirSync(out,{recursive:true});
async function gate(page,id,home){
  await page.evaluate(({id,home})=>{
    const I=PP.isle,D=I.fpDebug,f=I.fpState(),g=D.portalFrame(I.dest());
    PP.G.save.settings.gateSel=id;
    if(home){
      if(Math.abs(f.q.u-g.u)>1||Math.abs(f.q.v-g.v)>3.4)throw Error(id+' 回程未到门前');
    }else{
      const u=g.u-g.nx*2.4,v=g.v-g.ny*2.4,z=D.surf(u,v,g.z+1.81).z;
      if(!Number.isFinite(z)||D.bodyHits(u,v,z,7.8))throw Error(id+' 门外不能站立');
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{vz:0,air:false,swim:false,under:false,auto:null,pose:null,crouch:false,crouchT:false,eyeH:null,camZ:null,_cam:null});
    }
    f.yaw=Math.atan2(g.v-f.q.v,g.u-f.q.u);f.pitch=-.097;
    f.keys.clear();f.keys.add('f');f.keys.add('run');D.doorPush(home);D.doorWalk();
  },{id,home});
  await page.waitForFunction(()=>{const s=PP.isle.fpDebug.portalStatus();if(s.error||s.fallback)throw Error(s.error||s.fallback);return s.ready},null,{polling:75});
  await page.waitForTimeout(740);
  return page.evaluate(({id,home})=>{
    const I=PP.isle,D=I.fpDebug,f=I.fpState(),target=home?null:id;
    let ticks=0;
    for(;ticks<240&&I.dest()!==target;ticks++){D.tick(1/60);D.doorWalk()}
    f.keys.clear();
    if(I.dest()!==target||f.fade||D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))throw Error('过门失败 '+id);
    return {ticks,at:{...f.q}};
  },{id,home});
}
async function run(page){
  const info=await page.evaluate(async({sky,species})=>{
    if(!PP.g3.init()||!await PP.g3.fullWorld())throw Error('WebGL2 或精细材质不可用');
    const e=PP.env.get(),[phase,hour,light,season,kind,fx]={
      day:['day',14.25,1,'summer','clear',{}],dusk:['dusk',18.1,.444,'autumn','partly',{cloud:.35}],
      rain:['day',13,1,'spring','rain',{rain:.636,cloud:.95,dark:.2,wind:.6}],
      snow:['day',11,1,'winter','snow',{snow:.63,cloud:.91,dark:.1,wind:.37}],night:['night',21.5,0,'winter','clear',{}]
    }[sky];
    const date=new Date(2026,{winter:0,spring:3,summer:5,autumn:9}[season],18,Math.floor(hour),Math.round(hour%1*60));
    PP.env.get=()=>({...e,date,season,holiday:null,time:{...e.time,phase,hour,light,rise:6,set:18},weather:{...e.weather,kind},fx});
    PP.season=()=>season;
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,isleBg:true,fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:78,fpSpeed:1});
    if(!PP.JOURNEY.enter(true))throw Error('从极简展开世界失败');
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    if(species){
      const p=PP.isle.fpState().p,coat=PP.SPECIES[species].coats[0];
      p.d.species=species;p.d.coat=coat;p.pal=PP.Pet.create(species,coat,'工匠').pal;
    }
    return {renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),width:PP.G.W,height:PP.G.H,sky,season,species:PP.isle.fpState().p.d.species};
  },{sky,species});
  if(mode==='shots'||mode==='film'){
    if(worlds!=='farm')throw Error('风磨镜头请指定 farm');
    await gate(page,'farm',false);
    return require('./sample-mill.cjs')(page,info,out,width,height,mode);
  }
  const report={info,trips:[],issues:[]};
  for(const id of worlds.split(',')){
    const gateIn=await gate(page,id,false);
    const r=await page.evaluate(async({id,mode,burn})=>{
      const I=PP.isle,D=I.fpDebug,f=I.fpState(),Z=PP.DEST,g=PP.g3;
      D.nav();
      const gl=g.canvas().getContext('webgl2'),cv=document.createElement('canvas');
      cv.width=PP.G.W;cv.height=PP.G.H;
      const x=cv.getContext('2d'),out={id,count:D.cpu().p.length/9,stops:[],issues:[]};
      const check=(b,m)=>{if(!b)out.issues.push(m)};
      const stroke=async(name,u,v,h=6.2,a,yaw)=>{
        f.yaw=yaw??Math.atan2(v-f.q.v,u-f.q.u);
        const target=Z.surfZ(id,u,v)+h;
        f.pitch=a??Math.atan2(target-f.q.z-(f.eyeH||PP.HOME_PETS.height(f.p)*.688),Math.hypot(u-f.q.u,v-f.q.v)*2.45);
        Object.assign(f,{_cam:null,_camT:null,aim:null,aimT:-Infinity,waitPick:null,eyeH:null,camZ:null});
        g.cancelHover?.();
        for(let i=0;i<3;i++){
          if(i&&a==null&&f._hero?.eyeWorld){
            const [ex,ey,ez]=f._hero.eyeWorld;
            f.pitch=Math.atan2(target-ez,Math.hypot(u-ex,v-ey)*2.45);
            f._cam=f._camT=f.waitPick=null;f.aimT=-Infinity;
          }
          x.clearRect(0,0,cv.width,cv.height);f.last=performance.now();I.renderBack(x);I.renderFront(x);
          if(f._herr||f._petError||!f._hero)throw Error(f._herr||f._petError||'没有角色');
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
          const code=gl.getError(),lost=gl.isContextLost();
          if(lost||code)throw Error(id+'/'+name+' 显卡异常 '+JSON.stringify({code,lost,i,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight}));
          await new Promise(r=>setTimeout(r,0));
        }
        await window.captureRural(id+'-'+name,cv.toDataURL('image/jpeg',.948).split(',')[1]);
        const hot=D.hot();
        return {yaw:f.yaw,pitch:f.pitch,aim:f.aim,hit:hot?.site?.pk||hot?.pk};
      };
      const walk=async(name,u,v,t)=>{
        const before={...f.q},go=u==null?false:D.go(u,v,1);
        let n=0,hits=0,skip=0;
        while(f.auto&&n++<1400){
          const {u:x,v:y}=f.q;
          D.tick(1/30);
          if(Math.hypot(f.q.u-x,f.q.v-y)>1.1)skip++;
          if(D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))hits++;
        }
        for(let i=0;i<8;i++)D.tick(1/30);
        const miss=u==null?0:Math.hypot(u-f.q.u,v-f.q.v);
        check(miss<.91&&!hits&&!skip&&!f.air&&!f.swim,name+' 可达检测失败 '+JSON.stringify({u,v,before,after:f.q,n,miss,hits,skip}));
        const photo=t?await stroke(name,...t):{};
        out.stops.push({name,go,at:{...f.q},n,miss,hits,skip,...photo});
      };
      const kiln=id==='forest'&&mode==='stall'?PP.CRAFTYARDS.district(id):null;
      const winding=kiln?[]:Z.roads(id),k=id==='brook',wk=kiln?[kiln.u,kiln.v]:PP.COUNTRY3D.stalls[id],demo=mode==='demo'||mode==='all';
      check(out.count<250000,id+' 场景超过预算');
      await walk('door',null,null,kiln?[kiln.u,kiln.v,5]:[24,29,6]);
      if(!kiln)await walk('road',24,42.68,[k?26:24.86,29.7,5.91]);
      if(wk){
        const [x,y]=wk,post=PP.CRAFTYARDS.district(id),h=Z.surfZ(id,x,y);
        let lo=h,hi=h,blocked=0;
        for(let i=-3;i<=3;i++)for(let j=-4;j<=4;j++){
          const [u,v]=post.uv(j/2,i/2),z=Z.surfZ(id,u,v);
          lo=Math.min(lo,z);hi=Math.max(hi,z);
          if(!D.navFree(1,u,v)||D.bodyHits(u,v,z+.27,7.8))blocked++;
        }
        const approach=post.uv(0,2.094);
        const workers=Object.values(post.work).flatMap(q=>[-.257,0,.257].map(d=>post.uv(q.x,q.y+d)));
        const positions=[post.uv(1.206,-.044),post.uv(-1.206,-.044),approach,post.stand,...workers];
        const footprint=positions.map(([a,b])=>{
          const ground=Z.surfZ(id,a,b),step=D.surf(a,b,ground+1.13).z;
          return {u:a,v:b,ground,step,nav:D.navFree(1,a,b),raw:D.bodyHits(a,b,ground+.17,7.8),
            clear:Number.isFinite(step)&&!D.bodyHits(a,b,step+.096,7.8)};
        });
        // 坡面取得实际踩到的体素顶。另记连续草地高度用于定位顶差，不把脚下的土当作身前的墙。
        const free=footprint.map(s=>s.nav&&s.clear&&(kiln||!s.raw)?true:false);
        out.job={x,y,h,lo,hi,blocked,free,footprint};
        if(kiln)check(free.slice(2).every(Boolean),'林间坡道没有留出工作位 '+JSON.stringify(out.job));
        else check(hi-lo<.143&&free.every(Boolean),'摊位站位或高差异常 '+JSON.stringify(out.job));
        if(mode==='stall'){
          // 走账册给出的站位，保持地图交还的镜头，不能把准星手动拉向新模型。
          D.walkAddress(post);
          let n=0,hits=0,air=0;
          while((f.mapGoal||f.auto)&&n++<1180){
            D.tick(1/30);
            if(D.bodyHits(f.q.u,f.q.v,f.q.z+.096,7.658))hits++;
            if(f.swim||f.air)air++;
          }
          const d=Math.hypot(post.stand[0]-f.q.u,post.stand[1]-f.q.v);
          const still={...f.q},yaw=f.yaw,pitch=f.pitch;
          const raw=await stroke('post',x,y,3.248,pitch,yaw),hot=D.hot(),eye=D.cam().eye;
          const row=out.post={name:post.nm,pk:post.pk,n,hits,air,d,at:still,eye,yaw,pitch,
            clear:!D.bodyHits(eye[0],eye[1],eye[2]-.088,.176),hit:raw.hit,why:hot&&D.fpRange(hot)};
          check(d<.579&&!f.auto&&!f.mapGoal&&!hits&&!air&&row.clear,'商贩工作点不可达 '+JSON.stringify(row));
          check(!row.why&&raw.hit===post.pk,'抵达时未指向工作点 '+JSON.stringify(row));
          // 俯视、普通肩后与回眼位逐档渲染，再由真实键盘打开原页。不居中、不重走。
          const conf=PP.G.save.settings,prior={fpDist:conf.fpDist,worldHigh:conf.worldHigh};
          row.angles=[];
          try{
            for(const [tag,d,high] of [['shoulder',5.25,false],['above',5.25,true],['eyes',0,false]]){
              Object.assign(conf,{fpDist:d,worldHigh:high});
              for(let k=0;k<93;k++){
                f._cam=f._camT=null;
                const old=f.shoulder;D.cam();
                const goal=high?(conf.worldZoom||22):kiln?Math.min(3.115,d):d;
                if(Math.abs(f.boom-Number(high))<.006&&Math.abs(f.camD-goal)<.025&&
                   (d===0||old!=null&&Math.abs(old-f.shoulder)<.0001))break;
              }
              const photo=await stroke('post-'+tag,x,y,post.targetHeight,pitch,yaw);
              const cam=D.cam();
              const pose={tag,pick:photo.hit,eye:cam.eye,third:cam.third,lock:f.bankAim?.desk||false,
                clip:D.bodyHits(cam.eye[0],cam.eye[1],cam.eye[2]-.093,.186)};
              row.angles.push(pose);
              check(!pose.clip&&pose.lock&&pose.pick===post.pk&&!!pose.third===!!d&&
                f.q.u===still.u&&f.q.v===still.v&&f.q.z===still.z,'摊前换视角失败 '+JSON.stringify(pose));
            }
          }finally{
            Object.assign(conf,prior);
            Object.assign(f,{_cam:null,_camT:null,camD:0,highTilt:0});
          }
          if(kiln&&burn){
            // 验证渲染器正常请求工位物件。只把账目副本传给模型，不能修改或推进原存档。
            const art=PP.CRAFTYARDS,field=art.field;
            row.kiln=[];
            try{
              for(const [name,wood,ready,n]of [['cold',0,0,0],['sealed',11,5,18],['char',21,-1,18],['last',3,-1,3],['empty',0,0,0]]){
                let calls=0,smoke=0;
                art.field=function(mesh,p,o,account){
                  if(p?.world!=='forest'||!account?.port)return field(mesh,p,o,account);
                  const count=mesh.w.length;
                  const kiln=ready?{ready:account.slot+ready,n}:null;
                  const sample={...account,pool:{...account.pool,wood},port:{...account.port,kiln}};
                  field(mesh,p,o,sample);
                  calls++;
                  for(let j=count;j<mesh.w.length;j++)if(mesh.w[j]<-997&&mesh.w[j]>=-998&&(mesh.m[j]&31)===5)smoke++;
                };
                const photo=await stroke('kiln-'+name,x,y,post.targetHeight,pitch,yaw);
                row.kiln.push({name,calls,smoke,hit:photo.hit});
                check(calls>0&&!!smoke===(ready>0)&&photo.hit===post.pk&&f.q.u===still.u&&f.q.v===still.v,'窑火阶段送绘或命中错误 '+name);
              }
            }finally{art.field=field;}
          }
          if(!row.why&&raw.hit===post.pk){
            await window.ruralE();
            await new Promise(r=>setTimeout(r,48));
            const page=document.querySelector('.vl-leaf');
            row.open=!!page;
            if(page){
              row.title=page.textContent.trim().slice(0,62);
              await window.releaseMill();
              await new Promise(r=>setTimeout(r,77));
              row.closed=!document.querySelector('.vl-leaf');
              if(!row.closed)PP.hud.close();
            }
            check(row.open&&row.closed,'键盘打开或关闭工场读物异常 '+JSON.stringify(row));
          }
        }
        await walk('work',...approach,mode==='short'?null:[x,y,3.577]);
      }
      if(kiln){
        const gt=D.portalFrame(id);
        await walk('return',gt.u-2.5*gt.nx,gt.v-2.5*gt.ny,[gt.u,gt.v,7]);
        return out;
      }
      if(mode!=='short'){
        const [a,b]=winding[Math.floor(winding.length*.51)];
        await walk('fork',a,b,k?[21.9,28,4.37]:[15.3,28.1,5.84]);
        if(k){
          await walk('jetty',22.25,29.25,[23,20,4]);
          await walk('west',12,24,[19,18,8]);
        }
      }
      if(k){
        await walk('out',27.02,39.86,[31,36,8.54]);
        await walk('porch',31,39.6,[31,35.4,7.25]);
        await walk('room',31,37.46,[31,35.2,3.631]);
        await walk('look',null,null,[21.65,30.42,7.2]);
      }else{
        await walk('out',id==='pasture'?25.86:25.64,35.167,[30,28,9.46]);
        await walk('porch',30,33.62,[30,28,8.92]);
        if(demo){
          // 在屋外用真实的拾取和键盘请求学艺。路上不得取得奖励，抵达后桌面仍需能直接拾取。
          const before=PP.CIV.has(Z.B[id].know);
          if(D.hot()?.k!=='lmk')await walk('post',null,null,[30,25.91,5.417]);
          const behind=D.hot()?.k;
          check(behind==='lmk','室外拾取 '+behind);
          const from={...f.q};
          if(behind==='lmk')await window.ruralE();
          let n=0,hits=0,skip=0;
          while((f.mapGoal||f.auto)&&n++<1300){
            const {u:x,v:y}=f.q;
            D.tick(1/30);
            if(D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))hits++;
            if(Math.hypot(f.q.u-x,f.q.v-y)>1.1)skip++;
          }
          const stop={...f.q},near=PP.COTTAGES.samplePlace(id);
          const expect=Math.hypot(stop.u-near.u,stop.v-near.v)<1.985;
          const early=before!==PP.CIV.has(Z.B[id].know);
          const yaw=f.yaw,pitch=f.pitch;
          await walk('arrive',null,null,[stop.u+Math.cos(yaw),stop.v+Math.sin(yaw),0,pitch]);
          const aimed=D.hot()?.k;
          out.auto={from,stop,n,hits,skip,early,yaw,pitch,aimed};
          check(n>0&&n<1300&&!early&&!skip&&!hits&&expect&&aimed==='lmk','案前引导 '+JSON.stringify(out.auto));
        }
        await walk('room',30,29.26,[30,25.48,5.854]);
        if(id==='farm'&&(mode==='drive'||mode==='roster')){
          const bag=k=>PP.econ.E().bag[k]||0;
          const before=bag('breadflour'),wheat=bag('wheat')+1;
          PP.econ.give('wheat',1);
          const unchanged=()=>bag('breadflour')===before&&bag('wheat')===wheat;
          const expect=(condition,msg)=>{if(!condition)throw Error('风筛 '+msg+' '+JSON.stringify({at:f.q,hot:D.hot()?.label,work:f.work?.verb}));};
          const approach=async tag=>{
            await walk('sieve-'+tag,30,29.26,[30,25.48,5.854]);
            expect(D.hot()?.viaSieve,'筛框没有单独识别');
            await window.ruralE();
            let n=0,moved=0;
            while((f.mapGoal||f.auto)&&n++<400){
              const {u,v}=f.q;
              D.tick(1/30);
              const d=Math.hypot(f.q.u-u,f.q.v-v);
              expect(d<1.1&&!D.bodyHits(f.q.u,f.q.v,f.q.z,7.8),'前往石磨时穿墙或卡住');
              moved+=d;
            }
            const {yaw,pitch}=f;
            await walk('stone-'+tag,null,null,[f.q.u+Math.cos(yaw),f.q.v+Math.sin(yaw),0,pitch]);
            expect(n>0&&n<400&&moved>.1&&!f.work&&unchanged(),'还没推磨就有进度或取用了材料');
            expect(D.hot()?.site?.pk===7103&&!D.hot().viaSieve,'准星没有落在手磨上');
            if(tag==='break'&&mode==='roster'){
              // 手磨前的真实中心拾取。每次换主角重新求眼高，不能只交换一张截图。
              const p=f.p,save={species:p.d.species,coat:p.d.coat,pal:p.pal,dist:f.camD,pitch:f.pitch,aim:f.bankAim};
              const picks=out.angles={tested:0,missing:[],close:[]};
              try{
                for(const key of Object.keys(PP.SPECIES)){
                  const coat=PP.SPECIES[key].coats[0];
                  p.d.species=key;p.d.coat=coat;p.pal=PP.Pet.create(key,coat,'磨工').pal;
                  f.eyeH=null;
                  D.walkField(D.hotFromId(7103).site);
                  let k=0;
                  while((f.mapGoal||f.auto)&&k++<190)D.tick(1/30);
                  expect(k<190,'站在脚踏前不能再次对正 '+key);
                  for(const d of [0,5.4,10,14]){
                    PP.G.save.settings.fpDist=d;
                    Object.assign(f,{camD:d,eyeH:null,camZ:null,_hero:null,shoulder:null,orbit:null,
                      _cam:null,_camT:null,aim:null,aimT:-Infinity,last:performance.now()});
                    const cam=D.camera(),h=D.hot();
                    picks.tested++;
                    if(d&&!cam.third)picks.close.push([key,d]);
                    if(h?.site?.pk!==7103||h.viaSieve)picks.missing.push({key,d,picked:h?.label,cam,guide:f.bankAim});
                  }
                }
              }finally{
                Object.assign(p.d,{coat:save.coat,species:save.species});p.pal=save.pal;
                PP.G.save.settings.fpDist=save.dist;
                Object.assign(f,{camD:save.dist,eyeH:null,camZ:null,_hero:null,shoulder:null,orbit:null,bankAim:save.aim,
                  _cam:null,_camT:null,aim:null,aimT:-Infinity,last:performance.now(),pitch:save.pitch});
              }
              check(!picks.close.length,'低梁前丢失跟随 '+JSON.stringify(picks.close));
              check(!picks.missing.length,'未能对准石磨 '+picks.missing.length+' '+JSON.stringify(picks.missing.slice(0,2)));
            }
            await window.ruralE();
            expect(f.work?.verb==='grind'&&unchanged(),'按 E 没有开始推磨');
            return {n,moved};
          };
          // 在受力半途松开，检验停在哪里、松手恢复和再次接触。时钟只用于采样，按键走真实入口。
          const C=PP.COUNTRY3D,native=performance.now.bind(performance);
          const first=await approach('break'),hand=f.work;
          let hold=hand.t0+hand.dur*.376,angle;
          const cameraAt=t=>{
            f.last=hold=t;f._hero=f._cam=f._camT=null;
            const c=D.camera();
            if(f._herr||!f._hero||!c)throw Error(f._herr||'镜头未生成');
            return {actor:f._hero,cam:c};
          };
          try{
            performance.now=()=>hold;
            const before=cameraAt(hold),pose=C.millPose(.376,hand.turn);
            expect(before.actor.mill?.grip===1,'按 Esc 前还没握住');
            await window.releaseMill();
            expect(!f.work&&unchanged()&&f.millRelease,'Esc 没有中止');
            angle=C.millTurn();
            expect(angle>.01&&Math.abs(angle-pose.spin/(2*Math.PI))<1e-6,'松手瞬间摇柄转回起点');
            const loads=[],tilts=[];
            for(let j=0;j<=18;j++){
              const a=cameraAt(f.millRelease.at+j*1000/60);
              loads.push(a.actor.mill?.load||0);tilts.push(a.cam.pitch);
              expect(!j||loads[j]<=loads[j-1]+1e-6,'松开后手又伸向了磨盘');
              expect(!j||Math.abs(tilts[j]-tilts[j-1])<.214,'手一松，视线跳了 '+tilts);
            }
            expect(loads[0]>.999&&!loads.at(-1)&&C.millTurn()===angle,'收手未完成或磨盘移动');
            first.release={angle,loads,tilts};
          }finally{performance.now=native;}
          const second=await approach('walk');
          expect(Math.abs(f.work.turn-angle)<1e-6,'再碰手柄时丢失了角度');
          try{
            hold=f.work.t0+f.work.dur*.42;
            performance.now=()=>hold;
            const a=cameraAt(hold).actor;
            expect(a.mill?.grip===1&&Math.max(...a.contact)<.0001,'重新推磨时掌心滑脱');
            f.keys.add('b');D.tick(1/30);
            expect(!f.work&&unchanged()&&Math.abs(C.millTurn()-angle)>.05,'离开后仍在磨粉或吞了材料');
          }finally{f.keys.clear();performance.now=native;}
          const again=await approach('finish'),task=f.work;
          expect(Math.abs(task.turn-C.millTurn())<1e-6,'离开后再次靠近角度改变');
          const shots=[];
          if(mode==='roster'){
            const report=out.roster={species:[],poses:0,contacts:0,error:0,offset:0};
            const p=f.p,save={coat:p.d.coat,species:p.d.species,pal:p.pal};
            // 到终点的那一刻已恢复站姿。只把半开区间 [0,1) 算作劳动。
            try{
              performance.now=()=>hold;
              for(const species of Object.keys(PP.SPECIES)){
                const coat=PP.SPECIES[species].coats[0];
                p.d.species=species;p.d.coat=coat;p.pal=PP.Pet.create(species,coat,'师傅').pal;
                report.species.push(species);
                for(let i=0;i<36;i++){
                  const t=i/36,at=task.t0+task.dur*t;
                  const {actor:a}=cameraAt(at);
                  expect(a.who===species&&a.mill,'角色未更新 '+[species,t,a.who,a.intent?.action]);
                  report.poses++;
                  if(a.mill.grip===1){
                    const err=Math.max(...a.contact);
                    const offset=Math.hypot(a.frame.origin[0]-f.q.u,a.frame.origin[1]-f.q.v);
                    expect(err<.0001&&offset<.0001,'实景手部脱落 '+JSON.stringify({species,t,err,offset}));
                    report.error=Math.max(report.error,err);report.offset=Math.max(report.offset,offset);report.contacts+=2;
                  }
                }
              }
            }finally{Object.assign(p.d,{coat:save.coat,species:save.species});p.pal=save.pal;performance.now=native;}
          }
          try{
            for(const phase of [.118,.181,.338,.5,.715,.818,.9]){
              performance.now=()=>task.t0+task.dur*phase;
              const pair=[];
              for(const dist of [0,5.4]){
                PP.G.save.settings.fpDist=dist;
                Object.assign(f,{camD:dist,shoulder:null,orbit:null,_cam:null,_camT:null});
                const tag='handle-'+Math.round(phase*1000)+(dist?'-follow':'-first');
                const view=await stroke(tag,f.q.u+Math.cos(f.yaw),f.q.v+Math.sin(f.yaw),0,f.pitch);
                const actor=f._hero;
                expect(actor?.mill?.points?.length===2,'手磨没有用同一副身体');
                if(actor.mill.grip===1)expect(Math.max(...actor.contact)<.002,'手掌离柄 '+JSON.stringify({phase,dist,grip:actor.contact,eye:actor.eyeWorld,body:actor.frame.origin,head:actor.frame.eye,mouth:actor.mouthWorld,shoulders:actor.frame.shoulders,aim:actor.mill.points}));
                const sample={tag,view,eye:actor.eyeWorld,controls:actor.mill.points,
                  contact:actor.contact,grip:actor.mill.grip,paws:actor.frame.fore,cam:D.camera()};
                pair.push(sample);
              }
              for(const key of ['eye','controls','paws'])expect(pair[0][key].flat().every((a,i)=>
                Math.abs(pair[1][key].flat()[i]-a)<1e-7),'换视角后'+key+'移动');
              shots.push(pair);
            }
          }finally{performance.now=native;PP.G.save.settings.fpDist=0;f.camD=0;f._cam=f._camT=null;}
          if(f.work)await new Promise(r=>setTimeout(r,Math.max(1,f.work.t0+f.work.dur-performance.now()+25)));
          for(let i=0;i<10;i++)D.tick(1/30);
          expect(!f.work&&bag('breadflour')===before+1&&bag('wheat')===wheat-1,'消耗和产出应各一份');
          out.mill={first,second,again,shots,spent:wheat-bag('wheat'),gained:bag('breadflour')-before};
        }
        if(demo){
          const h={farm:4.55,garden:5.24,orchard:5.74,pasture:4.41,coffee:4.59}[id];
          const model=PP.COTTAGES.samplePlace(id),origin=Z.landmark(id);
          const expected={farm:[2.8,-.24],garden:[-2.85,-.38],orchard:[.70,-1.71],pasture:[-2.97,-.15],coffee:[0,-2.02]}[id];
          check(Math.hypot(origin.u+expected[0]-model.u,origin.v+expected[1]-model.v)<.13,'案板与示范坐标不一致');
          const target=[origin.u+expected[0],origin.v+expected[1],h],base=PP.DEST.B[id].know;
          const station=PP.COTTAGES.stance(id);
          const liveView=()=>[f.q.u+Math.cos(f.yaw),f.q.v+Math.sin(f.yaw),0,f.pitch];
          await walk('bench',station.u,station.v,target);
          out.actions=[];out.focus=[];
          // 近身从室内方向、案板侧缘发起学艺，检验演示能自己回到真实的操作面。末轮用转向键中断。
          const fromSide=async name=>{
            const dx=target[0]-f.q.u,dy=target[1]-f.q.v,a=Math.atan2(dy,dx);
            const even=PP.COTTAGES.benchFacing(id,f).pitch-.148;
            check(D.hot()?.k==='lmk','案板实物未命中 '+id);
            for(const [yaw,tilt] of [[Math.atan2(25.48-f.q.v,30-f.q.u),-.116],[a-.579,-.116],[a+.51,-.116],[a-.551,even],[a+.469,even],[a,even-.053]]){
              await walk(name,null,null,[f.q.u+Math.cos(yaw),f.q.v+Math.sin(yaw),0,tilt]);
              if(D.hot()?.k==='lmk')return;
            }
          };
          for(let n=0;n<4;n++){
            if(n===0||n===3&&id!=='pasture')await fromSide('begin'+n);
            const hit=D.hot(),prompt=PP.COTTAGES.label(id);
            check(hit?.k==='lmk','未对准示范 '+JSON.stringify(hit?.k));
            if(hit?.k!=='lmk')break;
            await window.ruralE();
            D.tick(1/60);
            let turns=0,skips=0,hitCount=0;
            while((f.auto||f.mapGoal)&&turns++<200){
              const {u:x,v:y}=f.q;
              D.tick(1/30);
              if(D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))hitCount++;
              if(Math.hypot(f.q.u-x,f.q.v-y)>1.1)skips++;
            }
            const handle=PP.COTTAGES.samplePlace(id);
            const distance=Math.hypot(f.q.u-handle.u,f.q.v-handle.v);
            check(!skips&&!hitCount&&turns<200&&distance<=2,'不在可操作的距离 '+JSON.stringify({n,turns,distance,skips,hitCount,q:f.q}));
            const began=performance.now();
            if(n===0||n===3){
              const active=!!f.sampleFocus,begin=f.yaw;
              if(n===3)f.keys.add('tr');
              D.tick(1/30);f.keys.delete('tr');
              const tookOver=!f.sampleFocus;
              for(let j=0;j<25;j++)D.tick(1/30);
              const aim=PP.COTTAGES.samplePlace(id),dx=aim.u-f.q.u,dy=aim.v-f.q.v;
              const frame=await stroke('facing-'+n,f.q.u+Math.cos(f.yaw),f.q.v+Math.sin(f.yaw),0,f.pitch);
              const camera=D.camera(),[u,v,h]=camera.eye;
              const off=Math.acos(Math.min(1,Math.max(-1,Math.cos(Math.atan2(aim.v-v,aim.u-u)-camera.yaw))));
              const tilt=Math.abs(Math.atan2(aim.z-h,2.45*Math.hypot(aim.u-u,aim.v-v))-camera.pitch);
              out.focus.push({n,active,begin,off,tilt,tookOver,
              bench:f._hero?.bench?.up,head:f._hero?.eyeWorld,look:f._hero?.focus,
              camera:[...camera.eye,camera.yaw,camera.pitch],pad:[f.q.u,f.q.v],towards:[f.yaw,f.pitch],
              locked:f.deskFocus?.id,aim:[aim.u,aim.v,aim.z]});
              if(!n){
                check(!f.sampleFocus&&off<.143&&tilt<.319,'演示不在视野 '+JSON.stringify(out.focus));
                await walk('focused',null,null,[f.q.u+Math.cos(f.yaw),f.q.v+Math.sin(f.yaw),0,f.pitch]);
              }else check(tookOver&&Math.abs(f.yaw-begin)>.048,'手动转向受阻 '+JSON.stringify(out.focus));
            }
            const next=PP.COTTAGES.label(id),known=PP.CIV.has(base);
            out.actions.push({prompt,next,known,hot:hit?.label,turns,distance,at:{...f.q}});
            check(next!==prompt&&known,'E 未学习或不可重复 '+prompt+' '+JSON.stringify({known,next}));
            if(next===prompt)break;
            await new Promise(r=>setTimeout(r,Math.max(0,521-(performance.now()-began))));
            if(n===2&&id==='pasture'){
              for(let j=0;j<26;j++)D.tick(1/30);
              const at=PP.COTTAGES.samplePlace(id);
              check(Math.hypot(at.u-origin.u+.105,at.v-origin.v+2.343)<.109&&turns>0,'未走到纺轮');
            }
            if(n===1)for(let j=0;j<23;j++)D.tick(1/30);
            const stageTarget=liveView();
            await walk('step'+n,null,null,stageTarget);
            await new Promise(r=>setTimeout(r,Math.max(0,1709-(performance.now()-began))));
            if(n===2)await walk('finish',null,null,stageTarget);
          }
          check(new Set(out.actions.map(a=>a.prompt)).size===3&&out.actions[0]?.prompt===out.actions[3]?.prompt,'未能轮完演示');
          await walk('back',30,29.26,null);
        }
        if(mode!=='short'){
          await walk('side',null,null,[27.55,28.43,5.25]);
          await walk('look',null,null,[30,35.15,7.15]);
          if(mode==='fields'||mode==='all'){
            await walk('yard',30,33.217,[30,35.6,6.227]);
            const around={
              farm:[[36.908,30.369,34.338,27.62],[16.758,34.996,13,33],[31.016,40.735,30.46,38.47]],
              garden:[[35.901,32.821,34.494,31.372],[16.946,31.727,13.28,32.547],[16.824,26.31,19.9,26.8]],
              orchard:[[37.084,33.603,36.7,31.8],[16.806,29.843,20.7,25.6],[31.86,39.971,29.75,38.45]],
              pasture:[[24.146,31.331,24.599,28.114],[18.152,29.421,15.194,29.435],[29.998,41.164,29.9,38.6]],
              coffee:[[23.477,29.629,25.812,27.178],[16.158,32.185,13.201,32.102],[19.419,22.992,19.42,20.2]]
            }[id];
            for(const [i,[x,y,a,b]] of around.entries())await walk('field'+i,x,y,[a,b,i?3.036:5.417]);
          }
        }
      }
      const gt=D.portalFrame(id);
      await walk('return',gt.u-2.5*gt.nx,gt.v-2.5*gt.ny,[gt.u,gt.v,7]);
      return out;
    },{id,mode,burn:process.argv.includes('--burn')});
    report.trips.push({gateIn,...r});report.issues.push(...r.issues);
    fs.writeFileSync(path.join(out,'walk.json'),JSON.stringify(report,null,2));
    console.log(id,'tri',r.count,'stops',r.stops.length,'job',r.job,'issues',r.issues);
    report.trips.at(-1).gateOut=await gate(page,id,true);
    if((mode==='demo'||mode==='all')&&id!=='brook'&&!await page.evaluate(id=>PP.CIV.has(PP.DEST.B[id].know),id)){
      report.issues.push(id+' 回家未保留手艺');
    }
    fs.writeFileSync(path.join(out,'walk.json'),JSON.stringify(report,null,2));
  }
  if(report.issues.length)throw Error('失败 '+report.issues.length);
  return {info,worlds:report.trips.length,shots:report.trips.reduce((n,s)=>n+s.stops.length,0)};
}
runPlaytest(run,{viewport:{width,height},async setup(page){
  page.setDefaultTimeout(240000);
  await page.exposeFunction('releaseMill',()=>page.keyboard.press('Escape',{delay:48}));
  await page.exposeFunction('ruralE',()=>page.keyboard.press('KeyE',{delay:48}));
  await page.exposeFunction('captureRural',(name,jpg)=>{
    if(!/^[a-z0-9-]+$/.test(name))throw Error('文件名无效');
    fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(jpg,'base64'));
  });
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let s=13811;
    Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  });
}}).catch(e=>{console.error(e);process.exitCode=1});
