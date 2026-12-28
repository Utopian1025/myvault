// node scripts/test-country-traverse.cjs <目录> [summer|winter|spring|autumn] [day|night|shower] [sights|picked|ripe|details|rows|levers|nectar|hands|grips|service|sheaves|calendar] [物种] [--follow=7] [--narrow]
// 临时档从传送口按地图行走，在固定步数拍前方、低头和来路。镜头移动，脚点和流向由游戏决定。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,season='summer',sky='day',sight='',species='']=process.argv.slice(2);
const follow=+(process.argv.find(x=>x.startsWith('--follow='))?.split('=')[1]??0);
if(follow&&!(follow>=4&&follow<=14))throw Error('跟随距离超出范围');
if(!folder||process.env.DESKTOPIA_GPU!=='1')throw Error('需指定截图目录且启用 DESKTOPIA_GPU=1');
const dir=path.resolve(folder);fs.mkdirSync(dir,{recursive:true});
runPlaytest(async page=>{
  await page.exposeFunction('stepFrame',(name,base64)=>{
    if(!/^[a-z0-9-]+$/.test(name))throw Error(name);
    fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(base64,'base64'));
  });
  await page.exposeFunction('laneCheck',detail=>fs.appendFileSync(
    path.join(dir,'miss.jsonl'),JSON.stringify(detail)+'\n'));
  const report=await page.evaluate(async({season,sky,sight,species,follow})=>{
    const {isle:I,g3:g,env,COUNTRY:C}=PP,D=I.fpDebug;
    if(!g.init())throw Error('WebGL 不可用');
    const gl=g.canvas().getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    if(!driver||/swiftshader|llvmpipe/i.test(driver))throw Error('未启用硬件 '+driver);
    const old=env.get(),rain=sky==='shower'?.79:0;
    PP.season=()=>season;
    env.get=()=>({...old,weather:{...old.weather,kind:rain?'rain':'clear'},
      time:{...old.time,phase:sky==='night'?'night':'day'},fx:{rain,wind:rain?.63:.27,snow:0}});
    const S=PP.G.save.settings;
    Object.assign(S,{fpFull:true,fpDist:follow,fpHands:true,fpMouse:false,fpKeysHide:true,fpQ:'fine',islePix:false});
    const misses=[],rays=[],harvest=[],levers=[],crank=sight==='levers',nectar=sight==='nectar';
    const key=()=>{for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'KeyE',key:'e',cancelable:true}));};
    const service=sight==='service',posts=[7123,7131,7132];
    const calendar=sight==='calendar';
    const lane={7100:['wheat','bundle'],7103:['grind'],7120:['fruit'],7123:['hive'],
      7130:['nest','lineNest'],7131:['feed'],7132:['fleece']};
    if(calendar){
      if(!await g.fullWorld())throw Error('精细场景载入失败');
      PP.econ.E().country={};
    }
    const sheaves=sight==='sheaves';
    if(sheaves){
      PP.econ.E().country={};
      PP.CIV.st().water=100;
      PP.econ.E().farm=[{crop:'carrot',t0:Date.now()-3141,water:0},null,null,null,null,null];
    }
    if(service)PP.econ.E().country={fed:Date.now()-18200,feedDay:new Date().toDateString()};
    if(crank){
      PP.econ.E().farm=[{crop:'tomato',t0:Date.now()-53000,water:1},null,null,null,null,null];
      PP.CIV.st().water=100;PP.econ.E().bag.apple=3;
    }
    const rows=sight==='rows',crops=rows?['corn','sunflower','sunflower','corn','corn','sunflower']:['sunflower','tomato','melon','corn','berry','pumpkin'];
    const hands=sight==='hands'||sight==='grips',carry=[7110,7113,7120,7130],handoffs=[],alloc=[],pieces=[];
    if(hands){
      const art=PP.COUNTRY3D,build=art.products,upload=g.upload,mark=new WeakMap();
      art.products=(m,id,h,o)=>{
        const result=build(m,id,h,o);
        if(o.site){
          const row={id,pk:o.site.pk,taken:o.taken||0,tri:m.p.length/9};
          mark.set(m,row);pieces.push(row);
        }
        return result;
      };
      g.upload=(m,old,stream)=>{
        const live=upload(m,old,stream),row=mark.get(m);
        if(row)alloc.push({...row,vao:live.vao,buffers:live.bufs.slice()});
        return live;
      };
    }
    if(rows||sight==='ripe'||sight==='details'||hands)PP.econ.E().farm=crops.map((crop,i)=>({crop,t0:Date.now()-8e8,water:i%3}));
    if(sight==='picked'){
      const now=Date.now(),day=new Date().toDateString();
      Object.assign(PP.econ.E(),{farm:Array(6).fill(null),country:{7100:now,7101:now,7102:now,7120:now,7121:now,7122:now,
        7123:day,7124:day,7130:day,7131:day,7132:now}});
    }
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=PP.G.W;canvas.height=PP.G.H;
    PP.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),frames=[],routes=[];
    if(species&&species!==f.p.d.species){
      const p=PP.Pet.create(species,PP.SPECIES[species].coats[0],species);
      Object.assign(p.d,{id:'harvest-'+species,wild:false,ownHome:'castle'});
      PP.addPet(p);S.mainId=p.d.id;
      if(S.mode==='mini')S.miniMain=p.d.id;
      PP.syncPets();I.fpRetarget();
      if(f.p!==p)throw Error('未切换物种 '+species);
    }
    const draw=()=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);f.last=performance.now();
      I.renderBack(ctx);I.renderFront(ctx);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      if(f._herr||gl.isContextLost()||gl.getError())throw Error(f._herr||'渲染中断');
    };
    const take=async(tag,angle=0,tilt=null,third=follow)=>{
      const a=f.yaw,b=f.pitch;f.yaw+=angle;if(tilt!=null)f.pitch=tilt;
      f._cam=f._camT=null;S.fpDist=third;f.camD=third;
      draw();draw();
      const key=I.dest()+'-'+tag;
      frames.push({key,at:{...f.q},yaw:f.yaw,pitch:f.pitch,third,aim:f.aim});
      await window.stepFrame(key,canvas.toDataURL('image/png').split(',')[1]);
      // 游戏可能在绘制中自然完成一次操作。只还原取景时刻意修改过的轴。
      if(angle)f.yaw=a;
      if(tilt!=null)f.pitch=b;
      // 同角度的取景之后仍然使用刚画过的那一帧；清空它会把苹果树旁已淡出的居民重新塞进拾取缓冲。
      if(angle||tilt!=null||follow!==third){f._cam=f._camT=null;f.camD=follow;S.fpDist=follow;}
    };
    const visit={farm:[7100,7103,7102],garden:[7116,7112,7117],orchard:[7123,7120,7125],
      pasture:[7130,7131,7132],coffee:[7140,7142,7143]};
    // details 仅看局部的接合、配色和质感，固定观察点不作步行和瞄准证据。
    const details={
      farm:[['pole',17.534,31.216,16.37,29.247,5.736],['furrow',17.37,27.735,14.31,26.467,1.471]],
      garden:[['bud',13.7,24.94,13.7,26.8,5.022],['leaf',19.9,25.06,19.9,23.2,3.798],
        ['berry',13.7,21.46,13.66,19.6,1.273],['drip',14.74,34.317,13.42,32.55,2.601],
        ['soil',8.77,31.616,8.77,29.45,1.891]],
      orchard:[['ladder',16.016,37.877,14.74,35.69,3.643],['pin',13.19,36.033,14.159,35.633,5.477],
        ['jars',29.08,40.217,29.52,38.45,3.38],['basket',31.913,39.119,30.59,38.45,3.862],
        ['peach',14.396,32.056,12.8,33.6,4.523],['pear',11.33,25.526,12.8,23.3,4.338],
        ['apple',21.76,27.575,20.7,25.6,4.34],['hive',34.632,32.386,36.7,31.8,2.631]],
      pasture:[['sling',11.456,30.568,12.88,32.18,5.461],['spool',16.241,32.191,13.5,33.8,1.431],
        ['stool',18.116,28.726,19.37,27.2,1.219],['nest',28.049,40.035,29.9,38.6,2.74],
        ['cistern',15.476,25.538,14.51,23.678,1.421]],
      coffee:[['mark',18.8,27.305,18.8,25.6,3.42],['cord',15.434,21.457,14.46,19.509,4.899],
        ['drawer',18.729,18.299,19.42,20.2,1.172],['spoke',19.796,22.383,19.78,20.934,2.523]]
    };
    for(const [id,pks]of Object.entries(visit)){
      if(calendar&&!['farm','orchard','pasture'].includes(id))continue;
      if(rows&&id!=='garden')continue;
      if(crank&&id!=='garden'&&id!=='orchard')continue;
      if(nectar&&id!=='orchard')continue;
      if(service&&!['orchard','pasture'].includes(id))continue;
      if(sheaves&&!['farm','garden','pasture'].includes(id))continue;
      if(hands&&!['garden','orchard','pasture'].includes(id))continue;
      await PP.HORIZON.prepare(id).ready;
      I.travel(id);D.rebuild();D.nav();
      if(follow)f.camD=S.fpDist=follow;
      if(id!==I.dest())throw Error(id+' 未到达');
      for(let i=0;i<26;i++)D.tick(1/30);
      if(sight==='details'){
        if(id==='garden'){
          const {u,v}=PP.DEST.landmark(id);
          details.garden.push(['jar',u+5.821,v+4.534,u+4.514,v+3.374,2.927],['porch',u,v+8.691,u,v,7.617]);
        }
        for(const [key,x,y,a,b,h]of details[id]){
          let q;
          for(let j=0;j<27&&!q;j++){
            const u=x+Math.cos(j*2.39)*.058*j,v=y+Math.sin(j*2.39)*.058*j;
            const z=D.surf(u,v,PP.DEST.surfZ(id,u,v)+1.44).z;
            if(Number.isFinite(z)&&!D.bodyHits(u,v,z+.085,7.64)&&!D.blocked(u,v,z))q={u,v,z,lv:1};
          }
          if(!q)throw Error(id+' '+key+' 无落脚点');
          const dx=a-q.u,dy=b-q.v,H=PP.DEST.surfZ(id,a,b)+h-q.z-5.748;
          Object.assign(f.q,q);
          Object.assign(f,{yaw:Math.atan2(dy,dx),pitch:Math.atan2(H,Math.hypot(dx,dy)*2.45),mapGoal:null,
            swim:false,air:false,vz:0,camZ:null,eyeH:null,auto:null,waitPick:null,aimT:-Infinity,aim:null,fade:0});
          await take(key);
        }
        continue;
      }
      if(calendar)await take('entry');
      if(!sight){await take('entry');await take('fieldside',-.68,-.32);}
      const all=C.sites(id).map(s=>s.pk);
      for(const pk of sight?(sight==='picked'?all.reverse():all):pks){
        if(calendar&&!lane[pk])continue;
        if(crank&&pk!==7116&&pk!==7125)continue;
        if(nectar&&pk!==7123&&pk!==7124)continue;
        if(service&&!posts.includes(pk))continue;
        if(sheaves&&![7100,7101,7102,7110,7131].includes(pk))continue;
        if(hands&&!carry.includes(pk))continue;
        const site=C.byPk(id,pk);
        D.mapToggle();D.mapRender(ctx,canvas.width,canvas.height);
        const map=D.mapState(),link=map.links?.find(x=>x.p.site===site);
        if(link)D.mapClick(link.x+39,link.y+12);else D.mapClick(map.r.X(site.u),map.r.Y(site.v));
        if(f.mapGoal?.site!==site)throw Error('地图未选中 '+pk);
        let step=0;
        for(;step<2000&&(f.mapGoal||f.auto);step++){
          D.tick(1/30);
          if(D.blocked(f.q.u,f.q.v,f.q.z))throw Error('穿模 '+JSON.stringify({id,pk,step,q:f.q}));
          if(sight)continue;
          if(step===9)await take(pk+'-walk');
          if(step===21)await take(pk+'-down',.286,-.822);
          if(step===36)await take(pk+'-back',Math.PI-.311,-.116);
          if(step===53)await take(pk+'-third',0,-.232,5);
        }
        if(step>=2000||f.swim||f.air)throw Error('未到 '+JSON.stringify({pk,step,q:f.q}));
        for(let i=0;i<14;i++)D.tick(1/30);
        if(sight){
          const {yaw,pitch}=f;
          // 跟随镜头还要查玩家尚未转头的第一眼；泵表与磨坊此时仍可能在自动取景。
          const samples=[[-.112,0],[.112,0],[0,-.054],[0,.054],[0,0]];
          if(follow)samples.unshift([0,0]);
          for(const [x,y]of samples){
            Object.assign(f,{yaw:yaw+x,pitch:pitch+y,_cam:null,_camT:null,aim:null,aimT:-Infinity,waitPick:null});
            g.cancelHover?.();
            // 异步拾取给浏览器一个提交帧的机会。单次 JS 执行内连续读图可拿到颜色，
            // WebGL 查询结果却尚未返回，不能把没有显示的提示当成命中。
            for(let s=0;s<(follow?6:3);s++){
              draw();
              if(!follow)continue;
              if(s>0&&f.aim)break;
              await new Promise(resolve=>setTimeout(resolve,6));
            }
            const hit=D.hot(),cam=D.cam();
            const row={pk,x,y,got:hit?.pk,label:hit?.label,aim:f.aim,out:hit&&D.fpRange(hit),
              eye:cam.eye,yaw:cam.yaw,pitch:cam.pitch,third:cam.third};
            rays.push(row);
            if(hit?.site!==site||row.out||follow&&(!cam.third||!row.aim||row.aim!==row.label)){
              misses.push(row);await window.laneCheck({id,...row,q:f.q,base:[yaw,pitch],actual:[f.yaw,f.pitch]});await take('miss-'+rays.length);
            }
          }
          await take(pk+'-arrival');routes.push({id,pk,step,yaw,pitch,q:{...f.q}});
          if(calendar){
            // 四季从同一条实走路线看工作前后。库存、食槽、巢床由正式动作改变，不手填结果。
            const old=performance.now,start=old.call(performance);
            let now=start;performance.now=()=>now;
            const tick=()=>{now+=1000/30;D.tick(1/30);};
            try{
              for(const verb of lane[pk]){
                const fail=msg=>{throw Error(msg+' '+JSON.stringify({id,verb,pk,season,site:C.action(site),
                  aiming:D.hot()?.pk,working:f.work?.verb,auto:f.auto?.fieldAct?.verb,q:f.q}));};
                const item={wheat:'wheat',bundle:'fieldMulch',grind:'breadflour',fruit:'apple',
                  hive:'honeyjar',nest:'henegg',lineNest:'fieldMulch',fleece:'combedwool'}[verb];
                const amount=()=>verb==='feed'?+(C.state(site).stage>1):PP.econ.E().bag[item]||0;
                const before=amount(),rawWheat=PP.econ.E().bag.wheat||0;
                draw();draw();
                if(C.action(site).verb!==verb||D.hot()?.site!==site)fail('没有自然选中');
                key();
                for(let i=0;i<720&&!f.work&&f.auto;i++){
                  tick();if(i%4===0)draw();
                  if(amount()!==before)fail('靠近途中结算');
                }
                const w=f.work;
                if(w?.verb!==verb||w.site!==site)fail('没有接受操作');
                const tag=pk+'-'+verb.toLowerCase();
                const transfer=async(progress,label)=>{
                  for(let i=0;i<90&&f.work&&now<w.t0+progress*w.dur;i++){
                    tick();if(i%4===0)draw();
                  }
                  if(!f.work||amount()!==before)fail('交接中途结算');
                  await take(tag+'-'+label);
                };
                // 单拍半程时，垫草已经从手里飞出，无法判断起手、松绑和窝沿落点是否相连。
                if(verb==='lineNest'){
                  await transfer(.305,'carry');
                  await transfer(.406,'loosen');
                }
                for(let i=0;i<130&&f.work&&now<w.t0+.51*w.dur;i++){
                  tick();if(i%4===0)draw();
                }
                if(!f.work||amount()!==before)fail('操作前半程提前结算');
                await take(tag+'-working');
                if(verb==='lineNest')await transfer(.68,'settle');
                if(verb==='bundle')await transfer(.749,'retract');
                for(let i=0;i<145&&f.work;i++){tick();if(i%4===0)draw();}
                for(let j=0;j<12;j++){tick();if(j%4===0)draw();}
                const after=amount(),next=C.action(site).verb;
                // 割麦一次得两份，一次磨粉只消耗一份。还有麦子时仍可继续磨下一份。
                const grain=PP.econ.E().bag.wheat||0;
                const complete=verb==='grind'?grain===rawWheat-1&&after===before+1&&(next===verb)===(grain>0):
                  next!==verb&&(verb==='lineNest'?after===before-1:after>before);
                if(f.work||!complete)fail('收工状态错误 '+[before,after,rawWheat,grain,next]);
                harvest.push({id,pk,verb,item,before,after,next});
                await take(tag+'-after');
                await take(tag+'-other',0,null,follow?0:6.4);
              }
            }finally{performance.now=old;}
            continue;
          }
          if(sheaves){
            const raw=performance.now,bag=PP.econ.E().bag;
            let tick=performance.now();performance.now=()=>tick;
            try{
              const step=(dt=1/30)=>{tick+=dt*1000;D.tick(dt);};
              for(const verb of site.kind==='wheat'?['wheat','bundle']:[pk===7110?'water':'feed']){
                const fail=why=>{throw Error(why+' '+JSON.stringify({verb,pk,q:f.q,hit:D.hot()?.pk,
                  canPutBack:f.work?.canPutBack,current:f.work?.verb,action:C.action(site).verb}));};
                const amount=()=>verb==='water'?PP.econ.E().farm[0].water:verb==='feed'?+(C.state(site).stage>1):
                  (bag[verb==='wheat'?'wheat':'fieldMulch']||0);
                const before=amount(),row={verb,pk,before,frames:[]};
                const keyframe=()=>{draw();draw();key();key();
                  if(f.work?.verb!==verb||f.work.site!==site||!f.work.canPutBack||C.action(site).verb!==verb)fail('工位没有按预期开始');
                  return f.work;
                };
                const move=(action,t)=>{
                  const until=action.t0+t*action.dur;
                  let j=0;
                  while(tick<until-.0001){
                    step(Math.min((until-tick)*.001,1/30));if(++j%4===0)draw();
                    if(f.work!==action||amount()!==before||f.swim||f.air)fail('收工前结算或中途脱离');
                  }
                  draw();
                  const keys=f._hero.objects.map(o=>o.key);
                  if(verb==='water'?!keys.includes('bedCan')||t>.417&&t<.83&&!keys.includes('drop'):
                     !keys.includes('pickerGrip')||t>=.312&&!keys.includes(verb==='bundle'?'strawBunch':verb))fail('实物没有到手');
                  row.frames.push([t,...new Set(keys)]);
                };
                move(keyframe(),.78);
                const ev=new KeyboardEvent('keydown',{key:'Escape',code:'Escape',cancelable:true});
                window.dispatchEvent(ev);window.dispatchEvent(new KeyboardEvent('keyup',{key:'Escape',code:'Escape'}));
                for(let k=0;k<21;k++){step();if(!(k%3))draw();}
                draw();
                if(!ev.defaultPrevented||f.work||f.countryReturn||amount()!==before||C.action(site).verb!==verb||PP.ui.modalOpen())fail('没能完整撤回');
                const a=keyframe();
                for(const t of [.314,.517,.796]){
                  move(a,t);
                  await take(pk+'-'+verb+'-'+Math.round(t*1000));
                  if(t===.517)await take(pk+'-'+verb+'-across',0,null,follow?0:6.5);
                }
                move(a,.99);step(.057);draw();draw();
                if(f.work||amount()-before!==(verb==='wheat'?2:1))fail('没有唯一结算');
                row.after=amount();harvest.push(row);
              }
            }finally{performance.now=raw;}
            continue;
          }
          if(service){
            // 外部只控制隔离页的时钟。选站、移动、羊走到梳毛架、发放物品和放回都由原交互触发。
            const [verb,item,gear,dose]=pk===7123?['hive','honeyjar','dipper','filledHoney']:
              pk===7131?['milk','freshmilk','cup','filledMilk']:['fleece','combedwool','fleece','wool'];
            const bag=()=>PP.econ.E().bag[item]||0,before=bag(),raw=performance.now;
            let clock=performance.now();
            const row={pk,verb,before,interrupts:[],starts:[],checks:0,frames:[]};
            const fail=msg=>{throw Error(msg+' '+JSON.stringify({pk,verb,q:f.q,yaw:f.yaw,pitch:f.pitch,
              auto:f.auto?.fieldAct?.verb,goal:f.mapGoal?.site?.pk,work:f.work?.verb,amount:bag(),job:C.action(site).verb,hot:D.hot()?.pk}));};
            const tick=(dt=1/30)=>{
              clock+=1000*dt;D.tick(dt);row.checks++;
              if(D.blocked(f.q.u,f.q.v,f.q.z)||f.swim||f.air)fail('工位行走碰撞');
            };
            const route=()=>{
              D.mapToggle();D.mapRender(ctx,canvas.width,canvas.height);
              const map=D.mapState(),link=map.links.find(x=>x.p.site===site);
              if(link)D.mapClick(link.x+39,link.y+12);else D.mapClick(map.r.X(site.u),map.r.Y(site.v));
              if(f.mapGoal?.site!==site)fail('中断后重选目标失败');
              for(let j=0;(f.mapGoal||f.auto)&&j<711;j++){
                tick();if(j%4===0)draw();
                if(f.work||bag()!==before)fail('重选时擅自开工');
              }
              for(let j=0;j<12;j++)tick();
              draw();draw();
              if(f.auto||f.mapGoal||D.hot()?.site!==site)fail('中断后未能走回工位');
            };
            const cancel=reason=>{
              const ev=new KeyboardEvent('keydown',{key:'Escape',code:'Escape',cancelable:true});
              window.dispatchEvent(ev);window.dispatchEvent(new KeyboardEvent('keyup',{key:'Escape',code:'Escape'}));
              if(!ev.defaultPrevented||f.work||f.auto||PP.ui.modalOpen())fail('未能单独撤销 '+reason);
              row.interrupts.push(reason);
            };
            const approach=()=>{
              draw();draw();if(D.hot()?.site!==site||C.action(site).verb!==verb)fail('准星不在工作面');
              key();key();
              if(!f.auto?.fieldAct?.service||f.work)fail('连按 E 跳过准备');
            };
            const start=()=>{
              approach();
              for(let i=0;i<651&&f.auto?.fieldAct?.service;i++){
                tick();if(i%3===0)draw();
                if(bag()!==before)fail('还未接触就结算');
              }
              const w=f.work;
              if(w?.site!==site||w.verb!==verb||!w.service||!w.canPutBack)fail('走到工位后动作没有开始');
              if(Math.hypot(w.service.u-f.q.u,w.service.v-f.q.v)>.003||Math.cos(w.service.yaw-f.yaw)<.9999)fail('工位姿态错误');
              if(verb==='fleece'&&!PP.DEST.groomPost())fail('羊未站稳就开始');
              row.starts.push({...f.q,yaw:f.yaw,pitch:f.pitch,lead:clock-w.t0,dur:w.dur});
              key();if(f.work!==w)fail('作业中按 E 重启');
              return w;
            };
            const pose=(w,t)=>{
              const until=w.t0+w.dur*t;
              let n=0;
              while(clock<until-.001){
                tick(Math.min(1/30,(until-clock)*.001));
                if(++n%4===0)draw();
                if(f.work!==w||bag()!==before)fail('过早结算或动作无故中断');
              }
              draw();
              const tools=f._hero.objects.map(o=>o.key);
              if(!tools.includes(gear)||t>.773&&!tools.includes(dose))fail('缺失器具或收成 '+tools);
              row.frames.push({t,tools});
            };
            try{
              performance.now=()=>clock;
              approach();cancel('approach');
              if(bag()!==before||C.action(site).verb!==verb)fail('准备阶段已扣物');
              for(let j=0;j<4;j++)tick();
              const first=start();
              pose(first,.787);cancel('return');
              for(let j=0;j<22;j++){tick();draw();}
              if(f.countryReturn||f.work||bag()!==before||C.action(site).verb!==verb)fail('装进容器后撤销失败');
              route();
              const turned=start();
              pose(turned,.211);
              f.yaw+=.209;tick();
              if(f.work||bag()!==before||C.action(site).verb!==verb)fail('转身没有放下工具');
              row.interrupts.push('turn');route();
              const last=start();
              for(const t of [.211,.497,.815]){
                pose(last,t);await take(pk+'-work-'+Math.round(1000*t));
                if(t===.497)await take(pk+'-across',0,null,follow?0:6.5);
              }
              pose(last,.986);tick(.049);
              for(let j=0;j<8;j++){tick();draw();}
              const expected=verb==='fleece'&&PP.CIV?.has('herding')?2:1;
              if(f.work||bag()-before!==expected||C.action(site).verb===verb)fail('完整动作未唯一结算');
              row.after=bag();row.next=C.action(site).verb;
              harvest.push(row);
            }finally{performance.now=raw;}
            continue;
          }
          if(nectar){
            const amount=()=>PP.econ.E().bag.honeyjar||0,before=amount();
            if(pk===7123){
              await take(pk+'-pollen',.536,-.475);
              await take(pk+'-path',.247,-.446,5);
            }
            draw();draw();
            if(D.hot()?.site!==site||C.action(site).verb!=='hive')throw Error('采蜜前准星错误 '+pk);
            key();key();
            // 第二次按键不能跳过走到检蜜槽的过程，等待时也不能先发蜂蜜。
            for(let i=0;i<211&&f.auto?.fieldAct?.service;i++){
              if(f.work||amount()!==before||D.blocked(f.q.u,f.q.v,f.q.z))throw Error('靠近蜂箱异常 '+pk);
              D.tick(1/30);
            }
            const w=f.work;
            if(w?.verb!=='hive'||w.site!==site||!w.service)throw Error('蜂箱未开始采蜜 '+pk);
            let seen=false;
            while(f.work){
              D.tick(1/30);draw();
              const t=performance.now()-w.t0;
              if(t>w.dur+2600)throw Error('采蜜超时 '+pk);
              if(!seen&&f.work&&t>w.dur*.486){await take(pk+'-fill');seen=true;}
              await new Promise(resolve=>setTimeout(resolve,27));
            }
            for(let j=0;j<9;j++){D.tick(1/30);draw();}
            await take(pk+'-return');
            key();D.tick(1/30);draw();
            const row={pk,before,after:amount(),seen,job:C.action(site).verb,hit:D.hot()?.pk};
            harvest.push(row);
            if(!seen||row.after-before!==1||row.hit!==pk||row.job!=='wait'||f.work)misses.push(row);
          }
          if(crank){
            const pan=x=>{
              Object.assign(f,{yaw:yaw+x,pitch,_cam:null,_camT:null,aim:null,aimT:-Infinity,waitPick:null});
              g.cancelHover?.();draw();draw();
              if(D.hot()?.site!==site||C.action(site).verb!==site.kind)throw Error('器具没有对准或材料不足 '+pk);
            };
            const value=()=>pk===7116?PP.econ.E().farm[0].water:PP.econ.E().bag.apple;
            const before=value();
            pan(-.112);key();key();
            if(f.auto?.fieldAct?.lever!==site||f.work)throw Error('未开始转身 '+pk);
            D.tick(1/30);f.yaw+=.085;D.tick(1/30);
            if(f.auto||f.work||value()!==before)throw Error('转头未中断 '+pk);
            pan(.112);key();
            const trace=[],look=()=>{
              const {eye,yaw,pitch,third}=D.cam();trace.push({eye,yaw,pitch,third});
            };
            let count=0;look();
            while(f.auto&&count<16){D.tick(1/30);draw();look();count++;}
            const w=f.work;
            if(!w||w.site!==site||C.action(site).verb!==w.verb||value()!==before)throw Error('未开工或提前扣料 '+pk+' '+count);
            key();
            if(w!==f.work)throw Error('连按造成重启 '+pk);
            let seen=false;
            while(f.work){
              D.tick(1/30);draw();
              const t=performance.now()-w.t0;
              if(t>w.dur+2600)throw Error('器具超时 '+pk);
              if(!seen&&f.work&&t>w.dur*.333){await take(pk+'-hold');seen=true;}
              await new Promise(done=>setTimeout(done,27));
            }
            await take(pk+'-return');
            const angle=Math.max(...trace.slice(1).map((s,i)=>Math.hypot(
              Math.atan2(Math.sin(s.yaw-trace[i].yaw),Math.cos(s.yaw-trace[i].yaw)),s.pitch-trace[i].pitch)));
            const row={pk,before,after:value(),turn:count,verb:w.verb,hit:D.hot()?.pk,angle,trace};
            levers.push(row);
            if(!seen||row.after-before!==(pk===7116?1:-1)||row.hit!==pk)misses.push(row);
          }
          if(hands||rows&&site.kind==='plot'||sight==='ripe'&&(pk===7110||pk===7113)){
            draw();draw();
            if(D.hot()?.site!==site){misses.push({pk,when:'before-press',got:D.hot()?.pk});continue;}
            const field=site.kind==='plot',verb=field?'pick':site.kind,seed=field?C.state(site).crop:site.kind;
            const item=field?PP.econ.CROPS[seed].item:verb==='fruit'?'apple':'henegg',bag=()=>PP.econ.E().bag[item]||0,before=bag();
            if(hands){
              const old=alloc.findLast(a=>a.pk===pk),base=old?.tri,j=pieces.length;
              if(!base)throw Error('工位网格缺失 '+pk);
              key();key();
              const attempt=f.work;
              if(!attempt?.canPutBack||attempt.pk!==pk)throw Error('连按后不能放回 '+pk);
              // 仅中止用例把隔离时钟拨至动作中段。第二次仍按游戏原速跑完整动作。
              attempt.t0=performance.now()-attempt.dur*.516;
              D.tick(1/30);draw();
              const taking=PP.COUNTRY3D.taking(id,attempt,f._hero);
              const moved=pieces.slice(j),n=alloc.length;
              if(!taking||moved.some(s=>s.pk!==pk)||moved.at(-1)?.taken!==taking||
                 moved.at(-1).tri>=base||bag()!==before||gl.isVertexArray(old.vao)||old.buffers.some(b=>gl.isBuffer(b))){
                throw Error('交手时工位、旧缓存或背包不符 '+JSON.stringify({pk,taking,moved,base}));
              }
              const ev=new KeyboardEvent('keydown',{key:'Escape',code:'Escape',cancelable:true});
              window.dispatchEvent(ev);
              window.dispatchEvent(new KeyboardEvent('keyup',{key:'Escape',code:'Escape'}));
              const returned=performance.now();
              while(f.countryReturn){
                draw();D.tick(1/30);
                if(performance.now()-returned>1600)throw Error('放回后视角未恢复 '+pk);
                await new Promise(resolve=>setTimeout(resolve,16));
              }
              for(let k=0;k<4;k++){D.tick(1/30);draw();}
              const hit=D.hot()?.pk,restored=alloc.slice(n).filter(a=>a.pk===pk);
              if(!ev.defaultPrevented||f.work||bag()!==before||restored.length!==1||restored[0].tri!==base||hit!==pk||
                 PP.ui.modalOpen()||C.action(site).verb!==verb)throw Error('放回后工位/按键异常 '+JSON.stringify({pk,hit,base,n,work:f.work?.verb,restored:restored.map(s=>s.tri)}));
              const stale=alloc.filter(a=>a.id!==id&&(gl.isVertexArray(a.vao)||a.buffers.some(b=>gl.isBuffer(b))));
              if(stale.length)throw Error('上一座岛物产仍占用显存 '+pk);
              handoffs.push({pk,base,moved,taking,restored:restored[0].tri,hit,stale:stale.length});
              await take(pk+'-restored');
            }
            key();key();
            const w=f.work;
            if(!w||w.verb!==verb||w.site!==site)throw Error('未能收成 '+JSON.stringify({pk,verb,job:C.action(site).verb,
              target:D.hot()?.pk,work:w?.site?.pk,move:f.auto?.fieldAct?.verb,goal:f.mapGoal?.site?.pk,
              at:f.q,yaw:f.yaw,pitch:f.pitch,modal:PP.ui.modalOpen(),returning:!!f.countryReturn}));
            const moments=[['pick',.424],['pass',.641],['deposit',hands?.757:.807]],sample={},pending=[];
            while(f.work){
              D.tick(1/30);
              const t=performance.now()-w.t0;
              draw();
              if(t>w.dur+2600)throw Error('高秆采收超时');
              if(f.work&&moments.length&&t<w.dur&&t>w.dur*moments[0][1]){
                const [phase]=moments.shift();
                sample[phase]=t/w.dur;
                // 暂存本帧，动作完成后再编码，避免保存图片的开销跳过入篮瞬间。
                const key=id+'-'+pk+'-'+phase,shot=document.createElement('canvas');
                shot.width=canvas.width;shot.height=canvas.height;shot.getContext('2d').drawImage(canvas,0,0);
                pending.push({key,shot});frames.push({key,at:{...f.q},yaw:f.yaw,pitch:f.pitch,third:0,aim:f.aim});
              }
              await new Promise(resolve=>setTimeout(resolve,27));
            }
            for(const {key,shot}of pending)await window.stepFrame(key,shot.toDataURL('image/png').split(',')[1]);
            for(let j=0;j<9;j++){D.tick(1/30);draw();}
            await take(pk+'-bare');
            const row={pk,seed,gain:bag()-before,job:C.action(site).verb,hit:D.hot()?.pk,pitch:f.pitch,sample};
            harvest.push(row);
            if((field?row.job!=='sow':row.job===verb)||row.gain<=0||row.hit!==pk||hands&&moments.length)misses.push(row);
          }
          continue;
        }
        await take(pk+'-arrival');
        await take(pk+'-left',-.824,-.162);
        if(pk===7143)await take('canopy',0,.382);
        routes.push({id,pk,step,q:{...f.q}});
      }
    }
    return {driver,season,sky,follow,species:f.p.d.species,routes,frames,misses,rays,harvest,levers,handoffs};
  },{season,sky,sight,species,follow});
  fs.writeFileSync(path.join(dir,'paths.json'),JSON.stringify(report,null,2));
  if(sight==='details'){
    if(report.frames.length!==26)throw Error('机位不全 '+report.frames.length);
  }else if(sight==='calendar'){
    if(report.routes.length!==7||report.harvest.length!==9||report.misses.length)throw Error('未完整走过季节作业 '+JSON.stringify(report.misses));
  }else if(sight&&(report.routes.length!==(['levers','nectar'].includes(sight)?2:sight==='rows'?8:['hands','grips'].includes(sight)?4:sight==='service'?3:sight==='sheaves'?5:26)||report.misses.length||
    sight==='sheaves'&&report.harvest.length!==8||
    sight==='service'&&report.harvest.length!==3||
    ['hands','grips'].includes(sight)&&(report.harvest.length!==4||report.handoffs.length!==4)||
    sight==='levers'&&report.levers.length!==2||
    ['ripe','nectar'].includes(sight)&&report.harvest.length!==2||sight==='rows'&&report.harvest.length!==6))throw Error('准星未命中 '+JSON.stringify(report.misses));
  return {driver:report.driver,routes:report.routes.length,frames:report.frames.length,rays:report.rays.length};
},{nativeGPU:true,viewport:sight==='hands'||process.argv.includes('--narrow')?{width:652,height:802}:{width:920,height:596},setup:page=>page.addInitScript(({sight,season})=>{
  // 捡蛋必须等到当地早上六点。把隔离页的鸡舍验收放在正午，并让日内时钟照常走动。
  if(sight==='hands'||sight==='grips'||sight==='calendar'){
    const Clock=Date,month={winter:0,spring:3,summer:6,autumn:9}[season];
    const delta=(sight==='calendar'?new Clock(2026,month,18,12):new Clock().setHours(12,0,0,0))-Clock.now();
    window.Date=class extends Clock {
      static now(){return Clock.now()+delta;}
      constructor(...a){super(...(a.length?a:[Clock.now()+delta]));}
    };
  }
  window.requestAnimationFrame=()=>0;
},{sight,season})}).catch(e=>{console.error(e);process.exitCode=1;});
