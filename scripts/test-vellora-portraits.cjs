// 真实页面隔离档。依次走到岗位，另在脚下有承托的站位近看工作手势、远看身影。
// 只在测试浏览器加快游戏时钟，实际工单由镇里的模拟执行，工作状态、库存和人物位置不手造。
// 用法  node scripts/test-vellora-portraits.cjs <证据目录> [summer|winter] [metro,farm,... 或 night 或 walk] [旧脚本]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,season='summer',places='metro,farm,garden,pasture,orchard,forest',source]=process.argv.slice(2);
assert(out);fs.mkdirSync(out,{recursive:true});
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:964,height:634},
 async setup(page){
   if(source)await page.route('**/js/metro3d.js',r=>r.fulfill({body:fs.readFileSync(source,'utf8'),contentType:'text/javascript'}));
   page.setDefaultTimeout(140000);
   await page.addInitScript(season=>{
     window.requestAnimationFrame=()=>0;
     let seed=2072;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
     const Native=Date;
     window.qaNow=+new Native(2026,season==='winter'?0:6,18,0,1);
     window.Date=class extends Native{
       constructor(...a){super(...(a.length?a:[window.qaNow]));}
       static now(){return window.qaNow;}
     };
   },season);
   await page.exposeFunction('qaShot',(name,data)=>{
     assert(/^[a-z0-9_-]+$/i.test(name));
     const bytes=Buffer.from(data,'base64');assert(bytes.length>8800);
     fs.writeFileSync(path.join(out,name+'.jpg'),bytes);
   });
   await page.exposeFunction('qaStep',line=>fs.appendFileSync(path.join(out,'progress.log'),line+'\n'));
 }};
async function run(page){
 const report=await page.evaluate(async({season,places})=>{
   const P=PP,I=P.isle,D=I.fpDebug,C=P.METRO3D,M=P.METRO,L=P.TOWNLIFE,Q=P.QUARTER,G=P.g3;
   const {cos,sin,abs,hypot,PI}=Math;
   const notes=[],check=(ok,msg)=>{if(!ok)notes.push(msg);};
   if(!G.init())throw Error('WebGL2 初始化失败');
   const settings=P.G.save.settings;
   Object.assign(settings,{quiet:true,sound:false,fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false,fpAdaptive:false});
   const env=P.env.get();
   P.season=()=>season;
   P.env.get=()=>{
     const h=new Date().getHours(),night=h<6||h>=21;
     return {...env,time:{...env.time,phase:night?'night':'day',light:night?.021:.95},fx:{},weather:season==='winter'?'snow':'sun'};
   };
   P.setView('isle');I.sync();I.fpStart();
   await P.HORIZON.prepare('metro').ready;I.travel('metro');
   const origin=Date.now(),m=M.tick(),days=new Map(),workers=new Map();
   const at=slot=>{
     window.qaNow=origin+slot*M.STEP;
     if(!days.has(slot))throw Error('缺少时间快照 '+slot);
     P.econ.E().metro=structuredClone(days.get(slot));
   };
   for(let s=0;s<96*32;s++){
     window.qaNow=origin+s*M.STEP;
     M.advance(window.qaNow,true);
     if(s<96)days.set(s,structuredClone(m));
     const h=new Date().getHours();
     if(h<7||h>=18)continue;
     for(const p of L.list){
       if(workers.has(p.id))continue;
       const w=M.ecology.worker(m,p.id);
       if(!w.active||!w.duty)continue;
       workers.set(p.id,s);days.set(s,structuredClone(m));
     }
     if(workers.size===18&&s>95)break;
   }
   at(42);
   const f=I.fpState(),canvas=document.createElement('canvas');
   canvas.width=P.G.W;canvas.height=P.G.H;
   const ctx=canvas.getContext('2d'),gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
   const report={season,driver:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),legs:[],shots:[],issues:notes,
     active:Object.fromEntries(workers)};
   let now,actors=[],world='metro',t=58;
   const raw=performance.now.bind(performance),drawScene=G.draw;
   Object.defineProperty(performance,'now',{value:()=>now??raw(),configurable:true});
   // 第一人称主角和街坊分别上传。读取真正传给当前相机的批次，不能只记最后上传的那组手。
   G.draw=function(scenes,options){
     if(options.fp&&!options.pickAt)
       actors=scenes.flatMap(s=>(s?.actors||[]).map(a=>[a.pk>>5,a.shape.indices.length/3]));
     return drawScene.apply(this,arguments);
   };
   const blocked=()=>D.bodyHits(f.q.u,f.q.v,f.q.z+.096,7.68)||f.swim||f.air;
   const setView=async id=>{
     world=id;at(id==='pasture'?49:42);
     if(I.dest()!==id){await P.HORIZON.prepare(id).ready;I.travel(id);}
     D.rebuild();D.nav();
     f.keys.clear();Object.assign(f,{mx:null,my:null,auto:null,mapGoal:null});
     for(let i=0;i<18;i++)D.tick(1/30);
   };
   function walk(site){
     D.walkAddress(site);
     let n=0,bad=0,air=0,swam=0;
     const trace=[];
     for(;n<3200&&(f.auto||f.mapGoal);n++){
       D.tick(1/30);
       if(blocked()){
         const contact=D.bodyHits(f.q.u,f.q.v,f.q.z+.096,7.68);
         if(f.air)air++;
         if(f.swim)swam++;
         if(contact)bad++;
         trace.push({n,q:{...f.q},contact,air:!!f.air,swim:!!f.swim});
       }
     }
     for(let i=0;i<6;i++)D.tick(1/30);
     const [x,y]=site.stand;
     const d=hypot(f.q.u-x,f.q.v-y);
     report.legs.push({id:site.id,n,bad,d,air,swam,trace});
     check(d<.67&&bad===0&&swam===0&&air===0&&!f.air&&I.dest()===world,site.id+' 路线 '+[d,bad,air,swam]);
   }
   function put(u,v,z){
     const H=P.DEST.walkZ(world,u,v);
     if(!Number.isFinite(H)||H<.32||abs(H-z)>2.156)return false;
     const h=D.surf(u,v,H+.769).z;
     if(!Number.isFinite(h)||abs(h-H)>.689||D.bodyHits(u,v,h+.096,7.691))return false;
     Object.assign(f.q,{u,v,z:h,lv:1});
     Object.assign(f,{swim:false,air:false,under:false,auto:null,mapGoal:null,mx:null,my:null,vz:0,crouch:false,glide:false,freeMouse:false});
     f.keys.clear();return true;
   }
   function aim(a,h){
     f.yaw=Math.atan2(a.v-f.q.v,a.u-f.q.u);
     for(let j=0;j<3;j++){
       f._cam=f._camT=null;f.camZ=f.eyeH=null;
       const [x,y,z]=D.cam().eye;
       f.pitch=Math.atan2((a.z+h-z)*1.155,2.83*hypot(a.u-x,a.v-y));
     }
   }
   const people=()=>[...(world==='metro'?C.traffic():[]),...L.visible(world)];
   function draw(){
     ctx.clearRect(0,0,canvas.width,canvas.height);
     f.last=now;I.renderBack(ctx);I.renderFront(ctx);
     gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
     if(gl.getError()||gl.isContextLost()||f._herr||f._err)throw Error(f._herr||f._err||'WebGL 错误');
   }
   async function snap(key,time,pk,keep=true){
     now=time*1e3;
     Object.assign(f,{last:now,aim:null,aimT:-Infinity,waitPick:null,camZ:null,eyeH:null,_cam:null,_camT:null,fade:0});
     G.cancelHover();
     for(let i=0;i<4&&(i<2||!f.aim);i++){
       draw();await new Promise(r=>setTimeout(r,4));
     }
     const hot=D.hot(),who=people().find(a=>a.pk===pk);
     const info={world,key,time,pk,at:[f.q.u,f.q.v,f.q.z],clock:(Date.now()-origin)/M.STEP,
       hit:hot?.pk,blocked:!!blocked(),range:hot&&D.fpRange(hot)||'',batch:actors.filter(([k])=>k===pk).map(([,n])=>n),
       actor:who&&{id:who.id,working:!!who.working,busy:!!who.busy,talk:who.talk,step:who.step,u:who.u,v:who.v,z:who.z,d:hypot(f.q.u-who.u,f.q.v-who.v)}};
     now=null;
     if(keep){
       report.shots.push(info);check(!info.blocked,key+' 相机落脚不稳');
       const r=I.rect(),frame=document.createElement('canvas');frame.width=r.vw;frame.height=r.vh;
       const screen=frame.getContext('2d',{willReadFrequently:true});
       screen.drawImage(canvas,-r.vx0,-r.vy0);
       // 同机位中央取样，避开状态栏和玩家手部。仍含少量背景，不能当作纯材质采样。
       const pix=screen.getImageData(frame.width*.31,frame.height*.16,frame.width*.38,frame.height*.61).data;
       let peak=0,washed=0,luma=0;
       for(let j=0;j<pix.length;j+=4){
         const r=pix[j],g=pix[j+1],b=pix[j+2],v=Math.max(r,g,b),c=v-Math.min(r,g,b);
         if(v>219&&c>v*.63)peak++;
         if(Math.min(r,g,b)>244)washed++;
         luma+=.2126*r+.7152*g+.0722*b;
       }
       info.color={peak:4*peak/pix.length,washed:4*washed/pix.length,luma:4*luma/pix.length};
       await qaShot(key,frame.toDataURL('image/jpeg',.957).split(',')[1]);
       await qaStep(JSON.stringify(info));
     }
     return info;
   }
   async function observe(id,pk,base,shop=false,passer=false){
     const p=L.byId[id],fallback=p?Math.max(7,p.start)*4+1:42;
     at(workers.get(id)??fallback);
     t+=17;
     await snap('view',t,pk,false);
     let actor=people().find(q=>q.pk===pk);
     if(!actor){notes.push(id+' 未在岗');return;}
     const useful=p?P.METRO3D.appearance(id)[6]:1;
     const a=passer?[actor.u+cos(actor.yaw)*2.607,actor.v+sin(actor.yaw)*2.607]:base;
     const diff=Math.atan2(a[1]-actor.v,a[0]-actor.u);
     let found;
     const trial=async (angle,d,h,time,key)=>{
       if(!put(actor.u+cos(angle)*d,actor.v+sin(angle)*d,actor.z))return false;
       aim(actor,h*useful);
       const test=await snap(key,time,pk,false);
       actor=people().find(q=>q.pk===pk)||actor;
       if(!test.actor||!test.batch.length||test.hit!==pk)return false;
       // 避开从镜头前经过的访客，保留实际站位、交通与拾取。看得到锤头才算机位可用。
       const x=actor.u-f.q.u,y=actor.v-f.q.v,r=hypot(x,y);
       if(!passer&&people().some(q=>{
         if(q.pk===pk||abs(q.z-actor.z)>3.129)return false;
         const a=q.u-f.q.u,b=q.v-f.q.v,k=(a*x+b*y)/r;
         return k>-.131&&k<r-.35&&abs(a*y-b*x)<r*(d<2.19?1.162:.571);
       }))return false;
       return test;
     };
     const start=shop?[3.621,3.356]:passer?[2.904,3.403]:[3.268,2.848,2.526];
     for(const offset of walkOnly?[1.574,-1.574,1.337,-1.337,1.088,-1.088,.693,-.693,0]:[0,.21,-.21,.539,-.539,1.129,-1.129,1.577,-1.577,2.492]){
       for(const d of start){
         found=await trial(diff+offset,d,4.975,t+.181,id);
         if(found)break;
       }
       if(found)break;
     }
     if(!found){await snap('blocked-'+id,t+.181,pk);notes.push(id+' 相机无法看见目标');return;}
     const standing={...f.q};
     const angle=Math.atan2(f.q.v-actor.v,f.q.u-actor.u);
     const face=await snap(id+'-front',t+.314,pk);
     if(!passer)check(face.hit===pk,id+' 初见瞄准 '+face.hit);
     if(!passer){
       const sample=await snap(id+'-work',t+3.794,pk);
       check(sample.batch.length,id+' 没有网格');
       if(p&&workers.has(id))check(sample.actor?.busy&&sample.batch.length>=2,id+' 排了班找不到工具');
       check(sample.hit===pk&&!sample.range,id+' 工作时交互被挡');
       for(const [what,opts] of [
         ['side',[[.709,3.041],[-.81,2.841],[.511,3.118],[-.478,2.989]]],
         ['face',[[0,shop?3.017:1.832],[.133,shop?3.203:1.933],[-.199,shop?3.201:2.122],[.407,shop?3.215:1.846],[-.489,shop?3.237:1.912],[.698,1.949],[-.762,1.977]]],
         ['far',[[0,8.561],[.236,8.033],[-.388,8.167],[.679,10.291],[-.817,9.763]]]
       ]){
         if(what==='far'&&shop)continue;
         for(const [ofs,d]of opts){
           // 船匠身后约五秒处有旅人从两人中间经过。等到自然走开，再从同一位置看他的握槌。
           const clock=t+(what==='face'&&id==='boatwright'?8.482:5.112);
           if(!await trial(angle+ofs,d,what==='face'?6.081:4.691,clock,id))continue;
           await snap(id+'-'+what,clock,pk);break;
         }
       }
       check(report.shots.some(s=>s.key===id+'-face'),id+' 近处看不清手和脸');
       Object.assign(f.q,standing);aim(actor,4.964);
     }else{
       const steps=[];
       // 保持相机不穿过路人。相邻时刻用相同游戏时间步长，让支撑脚经历完整落地和收脚。
       for(let j=1;j<=36;j++){
         const time=t+.314+j/30;
         now=time*1e3;
         draw();
         const body=people().find(q=>q.pk===pk);
         if(!body||!actors.some(a=>a[0]===pk)){notes.push(id+' 走路时消失 '+j);break;}
         steps.push([body.u,body.v,body.z,body.step]);
         if(j===6||j===15||j===24||j===36){
           aim(body,4.109);
           await snap(id+'-'+({6:'step',15:'stride',24:'plant',36:'swing'}[j]),time,pk);
         }
         now=null;
       }
       (report.gait||={})[id]=steps;
     }
   }
   const nightOnly=places==='night',walkOnly=places==='walk';
   for(const id of nightOnly||walkOnly?['metro']:places.split(',')){
     await setView(id);
     if(id==='metro'){
       // 预约时间、商业、居民通行与手作屋内工作。
       for(const s of nightOnly||walkOnly?[]:C.sites){
         at(42);walk(s);
         const facing=await snap('walk-'+s.id,t+=1,s.pk);
         check(facing.hit===s.pk&&!facing.range,'柜台被挡 '+s.id+' '+facing.hit);
         await observe(s.id,s.pk,s.stand,true);
       }
       if(!nightOnly)for(const [id,pk] of [['courier',7410],['neighbour',7411],['tourist',7418],['cleaner',7419]])await observe(id,pk,null,false,true);
       if(walkOnly)continue;
       for(const p of nightOnly?[]:L.list.filter(p=>p.world==='metro')){
         const s=L.quays.find(q=>q.ids.includes(p.id))||p.base;
         await observe(p.id,p.pk,s.stand);
         if(s.regional){
           // 工作台与居民使用不同的拾取编号，在同一机位确认仍能点到桌面。
           at(workers.get(p.id)??(Math.max(7,p.start)*4+1));
           check(put(...s.stand,P.DEST.walkZ(id,...s.stand)),s.id+' 站位无效');
           // 柜前对焦按主角实际眼高和工具落点收束，避免用旧角色的固定 7.2 眼高。
           D.walkAddress(s);
           for(let j=0;j<30&&(f.auto||f.mapGoal);j++)D.tick(1/30);
           for(let j=0;j<14;j++){f._cam=f._camT=null;D.cam();}
           const a=await snap('stand-'+s.id,t+=1,s.pk);
           check(!a.range&&a.hit===s.pk,'工作台被挡 '+s.id+' '+a.hit);
         }
       }
       at(92);
       for(const h of Q.homes){
         const [u,v]=h.stand;
         if(!put(u,v,h.z)){notes.push(h.id+' 夜晚站位');continue;}
         const sleeping=P.WINDOWSILLS.resting(h,23*3600,new Set());
         if(sleeping.length!==h.household.length)notes.push(h.id+' 夜晚少人');
         if(!['stone','woodside','ringer','glazier'].includes(h.id))continue;
         const bed=sleeping[0].bed,[x,y,z]=bed.f(.867,-.113,bed.z+1.421);
         aim({u:x,v:y,z},0);
         await snap('night-'+h.id,t+=2,h.pk);
         // 先留住正常门口的帷幔遮挡，再从靠近床尾的过道侧望，保持被褥与帘子原样。
         for(const [side,forward] of [[-.648,-.437],[-.374,.208],[0,-.865],[.243,.181],[0,.863]]){
           const [a,b]=h.interior(side,forward,0);
           if(!put(a,b,h.z))continue;
           aim({u:x,v:y,z:z+.395},0);
           await snap('aisle-'+h.id,t+.18,h.pk);break;
         }
       }
     }else{
       const site=L.district(id);walk(site);
       const a=await snap('walk-'+id,t+=1,site.pk);
       check(a.hit===site.pk&&!a.range,id+' 岗位被挡 '+a.hit);
       for(const p of L.list.filter(p=>p.world===id))await observe(p.id,p.pk,site.stand);
     }
   }
   if(places==='metro,farm,garden,pasture,orchard,forest'){
     check(workers.size===18,'没有找到全部 18 位居民的工单');
     for(const [kind,n]of Object.entries({front:28,work:24,side:24,face:24,step:4,stride:4,plant:4,swing:4})){
       check(report.shots.filter(s=>s.key.endsWith('-'+kind)).length===n,'缺少 '+kind+' 机位');
     }
   }
   return report;
 },{season,places});
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
 assert.deepEqual(report.issues,[]);
 return {driver:report.driver,shots:report.shots.length,legs:report.legs.length,active:Object.keys(report.active).length};
}
runPlaytest(run,opts).catch(err=>{console.error(err);process.exitCode=1;});
