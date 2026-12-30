// 在独立存档中沿实景道路走进工坊，查看工作台、回身、出门。按键和碰撞使用第一人称接口。
// node scripts/test-wildlands.cjs [截图目录] [岛名列表或 all] [宽度] [机位列表] [季节] [时段]
// --shoals [岛名列表] 检查鱼群在水下实绘硬质表面之间的净空。
// --shoals all coral 附加检查静态姿态的软珊瑚和海扇。摇曳的柔软带草仍允许穿行。
// --shoals sea long 加密时间采样，--shoals lake coral autumn 可指定水下季节。
// --sites [岛名列表] 逐三角面裁切树冠、树干和岩面，含二次栽种的泉谷林，验证工坊室内与入口干燥、无侵入。
// --views [岛名列表] [季节] 从出生镜头对动物站位作静态遮挡筛查。
// --seasons [岛名列表] 独立检查四季建模。省略目录只做通行与学习检查。
// birds 在真实起点向上取景，只固定原航线上飞来的三个时刻。
// 机位有 spawn、approach、door、table、room、return、bark、canopy、bench、side、loft。chart 在南极单独检查记录仪。
// stove 从室内真实落脚处向林屋和雪屋的炉膛、汤锅或茶壶转头。两次取景之间不改站位。
// swim 从浅岸往返完整水道，附加 pan 可左右环视，still 仅跑通行不截图。
// pierFoot 在湿地栈桥外实地看水线、龙骨斜撑与深槽的接地处。
// swim,stroke 在入水、没顶、出水、上岸时各留 4 个连续物理步的原镜头，不重置相机。
// swim,turn 在岸上和深水各按方向键回看一段，存下每个物理步。
// survey 复拍岸格，arch 沿地面穿过岩桥，speed 另测 9 次同步绘制耗时。浏览器检查只允许原生显卡。
// close 额外定位至可以站立的近树位，分别检查树冠下方与树干底部。
// spawn 保留未经延时的出生画面，settled 补异步地图准备后的同机位，residents 从原地转向各站位。
// dive 使用鱼群水道附近单独的下潜起点。lamps 依次在地图选灯，走近后实测开关。
// 加 emblems 保留开关前后的实际灯冠近照。必须先通过地图选灯、行走与 GPU 拾取。
// learn 从室内瞄准工坊并实际使用，北极茶壶和南极记录仪在对应地点额外核查。
// visit 站在工坊门外实际按 E，确认只引路，自动到位后准星落到工坊，再按 E 学习。
// 配合 show 抓拍首学动作，以及野外任务纯推演后的室内结果。
// 配合 benchView 加验站稳后的原视线，不调用预置机位。分别记录首帧和站稳时的真实眼睛、镜头与学习键。
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs');
const path=require('node:path');
const [outArg,which='all',size,frames='spawn,door,table',season='summer',phase='day']=process.argv.slice(2);
const out=outArg&&path.resolve(outArg),width=Number(size)||820,height=Math.round(width*.603)+44;
const passages={antarctic:[13.19,15.2,.14],desert:[30.31,11.757,.212]};
const opts={
  viewport:{width,height},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      let seed=97531;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
  }
};
async function test(page){
  if(out)fs.mkdirSync(out,{recursive:true});
  const {driver,locations}=await page.evaluate(async({which,phase,season})=>{
    if(!PP.g3.init())throw Error('WebGL 2 初始化失败');
    const D=PP.DEST,I=PP.isle,env=PP.env.get();
    const locations=which==='all'?D.LIST.filter(id=>!D.local(id)&&!D.B[id].country):which.split(',');
    if(!locations.length||locations.some(id=>!D.LIST.includes(id)))throw Error('岛名不存在');
    PP.env.get=()=>({...env,time:{...env.time,phase},fx:season==='winter'?{snow:1}:{}});
    PP.season=()=>season;
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    PP.G.save.flags.journalWelcome=1;
    if(!PP.JOURNEY.enter(true))throw Error('无法展开主角所在世界');
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d');
    const render=()=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      I.renderBack(ctx);I.renderFront(ctx);
      const f=I.fpState();
      if(f._herr)throw Error(f._herr);
      if(gl.isContextLost()||gl.getError())throw Error('WebGL 渲染失败');
    };
    // 让首帧实际提交，再等高清着色器。避免在水面焦散尚未加载时拍照。
    render();
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    if(PP.g3.fullWorld){
      const ready=await Promise.race([PP.g3.fullWorld(),new Promise(r=>setTimeout(()=>r(false),120000))]);
      if(!ready||PP.g3.worldStage()!=='full')throw Error('精细材质层未载入');
    }
    window.shootWild=async (f,yaw,pitch)=>{
      Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),fade:0,yaw,pitch});
      render();
      if(f.waitPick){
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        await new Promise(r=>setTimeout(r,0));
      }
      const t=performance.now();
      render();
      const r=I.rect(),frame=document.createElement('canvas');
      frame.width=r.vw;frame.height=r.vh;
      frame.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      const png=frame.toDataURL().split(',')[1];
      return {png,readbackMs:Math.round(performance.now()-t),at:{...f.q},yaw,pitch};
    };
    window.strokeWild=(f,jpeg=false)=>{
      // 这一帧已由 D.tick 推进。清掉耗在上一张图片读回和压缩上的墙钟时间，
      // 防止 renderBack 再按一次当前键。保留镜头历史、方向、惯性和位置。
      f.last=performance.now();
      render();
      const r=I.rect(),frame=document.createElement('canvas');
      frame.width=r.vw;frame.height=r.vh;
      frame.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      const src=jpeg?frame.toDataURL('image/jpeg',.935):frame.toDataURL();
      return {png:src.split(',')[1],jpeg,at:{...f.q},yaw:f.yaw,pitch:f.pitch,
        swim:f.swim,under:f.under,air:f.air};
    };
    window.measureWild=f=>{
      const samples=[],startYaw=f.yaw;
      for(let i=0;i<11;i++){
        Object.assign(f,{_cam:null,camZ:null,eyeH:null,yaw:startYaw-.083+i*.017,last:performance.now(),fade:0});
        const t=performance.now();
        render();
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        if(i>1)samples.push(Math.round((performance.now()-t)*10)/10);
      }
      f.yaw=startYaw;
      const rank=samples.slice().sort((a,b)=>a-b);
      return {samples,median:rank[4],peak:rank[8]};
    };
    return {driver:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),locations};
  },{which,phase,season});
  console.log(driver);
  if(/swiftshader|warp|software|llvmpipe|basic render/i.test(driver))throw Error('需要原生显卡进行实机场景核验');
  const rows=[];
  for(const id of locations){
    const row=await page.evaluate(async ({id,frames,passages})=>{
      const I=PP.isle,D=I.fpDebug,W=PP.DEST;
      if(PP.HORIZON&&!(await PP.HORIZON.prepare(id).ready))throw Error('未加载远景 '+id);
      I.travel(id);
      const f=I.fpState();
      D.rebuild();f.keys.clear();f.auto=null;f.mx=null;f.my=null;
      for(let i=0;i<15;i++)D.tick(1/30);
      const spawn=W.spawn?.(id)||W.SPAWN,landmark=W.landmark(id);
      if(Math.hypot(f.q.u-spawn.u,f.q.v-spawn.v)>.07)throw Error(id+' 初始点错误');
      const steps=[],shots={};
      const shoot=async (key,yaw,pitch)=>{
        if(frames.includes(key))shots[key]=await window.shootWild(f,yaw,pitch);
      };
      await shoot('spawn',f.yaw,f.pitch);
      if(frames.includes('birds')&&W.B[id]?.fauna?.includes('bird')){
        // 第一人称仍站在落脚点。固定动态层的取样时刻，让本来掠过上空的鸟重复从同一角度入镜。
        const slots=W.flightSlots(id),outer=slots.at(-1),middle=slots.includes(2)?2:outer;
        for(const [key,i,a] of [['wings',middle,Math.PI/2],['swoop',outer,Math.PI/2-.341],['glide',outer,Math.PI/2+.374]]){
          const t=(a+Math.PI*2-i*1.3)/.15,{x,y,z}=W.flightPose(id,i,t);
          const yaw=Math.atan2(y-f.q.v,x-f.q.u);
          const pitch=Math.atan2((z-f.q.z-7.2)*.408,Math.hypot(x-f.q.u,y-f.q.v));
          try{
            PP.DEST={...W,dyn:(id,opts)=>W.dyn(id,{...opts,t})};
            shots[key]=await window.shootWild(f,yaw+.046,pitch-.076);
            shots[key].bird={i,t,x,y,z};
          }finally{PP.DEST=W;}
        }
        f.yaw=spawn.yaw;f.pitch=shots.spawn?.pitch||0;
      }
      if(frames.includes('settled')){
        // 给异步地图资源一次事件循环。原始出生画面仍单独保存。
        await new Promise(r=>setTimeout(r,80));
        await shoot('settled',f.yaw,f.pitch);
      }
      const paint=frames.includes('speed')?window.measureWild(f):undefined;
      if(frames.includes('residents')){
        const yaw=f.yaw,pitch=f.pitch;
        for(const {species,u,v,height,pk} of W.wildPositions(id)){
          const dx=u-f.q.u,dy=v-f.q.v,h=W.surfZ(id,u,v)+(height||3.2)*.612-f.q.z-7.2;
          const angle=Math.atan2(h*.408,Math.hypot(dx,dy));
          const frame=await window.shootWild(f,Math.atan2(dy,dx),angle);
          shots['resident-'+pk]={...frame,species};
        }
        f.yaw=yaw;f.pitch=pitch;
      }
      // 近处树干与高处枝叶各取一个方向。从玩家本来的位置转动镜头，保留地面遮挡。
      const lookAtTree=async key=>{
        if(!frames.includes(key))return;
        const high=key==='canopy';
        const ranked=W.trees(id).map(([u,v,form,z],i)=>{
          const dx=u-f.q.u,dy=v-f.q.v,d=Math.hypot(dx,dy);
          const near=d<1.31||dy>1||d>18;
          const score=Math.abs(d-(high?7.1:2.88))+(near?33:0)+Math.abs(dx)*.17;
          return {u,v,form,z,i,d,score,yaw:Math.atan2(dy,dx)};
        }).sort((a,b)=>a.score-b.score);
        if(!ranked.length)return;
        const tree=ranked[0],cpu=D.cpu(),height=[];
        for(let i=0;i<cpu.m.length;i+=3)if(Math.floor(cpu.m[i]/32)===W.PK.tree+tree.i)height.push(cpu.p[i*3+2]);
        const canopy=Math.max(...height);
        const rise=((high?canopy-2.389:tree.z+6.83)-f.q.z-7.2)*.408;
        const pitch=Math.min(1.13,Math.max(-1,Math.atan2(rise,tree.d)));
        await shoot(key,tree.yaw,pitch);
        shots[key].tree={i:tree.i,u:tree.u,v:tree.v,form:tree.form};
      };
      await lookAtTree('bark');await lookAtTree('canopy');
      let failure;
      // 由房间内的实际准星拾取，再走普通 E 键的 fpUse 分支。先对准本地道具，再观察手艺。
      const study={};
      async function workshopUse(){
        const base=W.landmark(id),floor=W.surfZ(id,base.u,base.v),energy=PP.econ.E();
        async function sight(name,targets,match){
          const attempts=[];
          for(const [x,y,z] of targets){
            const dx=base.u+x-f.q.u,dy=base.v+y-f.q.v,d=Math.hypot(dx,dy);
            const a=Math.atan2(dy,dx),b=Math.atan2((z+floor-f.q.z-7.2)*.408,d);
            f.aim=null;f.waitPick=null;PP.g3.cancelHover();
            const shot=await window.shootWild(f,a,b),hot=D.hot();
            attempts.push({kind:hot?.k,pk:hot?.pk});
            if(hot&&match(hot)){
              if(frames.length)shots[name]=shot;
              study[name]={ok:true,aim:[x,y,z],attempts};return true;
            }
          }
          study[name]={ok:false,attempts};
          return false;
        }
        if(id==='snow'){
          const seen=await sight('tea',[[.8,-2.06,4.36],[.804,-2.06,4.591],[.79,-2.06,4.24]],
            h=>h.k==='trail'&&h.pk===W.PK.tea);
          if(seen){
            f.p.n.energy=70;
            D.use();const first=f.p.n.energy;
            D.use();study.tea.gain=first-70;
            study.tea.ok=first===82&&f.p.n.energy===82&&!!energy.teaAt;
          }
        }else if(id==='antarctic'){
          const seen=await sight('station',[[0,-2.578,7.49],[-.251,-2.589,7.662],[.37,-2.64,7.211]],
            h=>h.k==='trail'&&h.pk===W.PK.station);
          if(seen){
            D.use();study.station.ok=Number.isFinite(energy.stationWind);study.station.wind=energy.stationWind;
          }
        }
        const targets=[[0,-1.98,3.584],[0,-2.11,4.197],[-.463,-1.963,3.71],[1.243,-1.956,3.551],
          [0,-2.27,6.911],[0,-2.52,3.177],[-1.717,-1.568,2.271],[1.846,-1.117,2.313],
          [0,-2.381,1.344],[0,-1.53,.173],[1.928,-1.892,6.12],[-2.425,-1.437,3.717]];
        const lesson=I.localLesson(id)||W.B[id].know;
        const seen=await sight('lesson',targets,h=>h.k==='lmk');
        if(seen){
          const first=PP.CIV.has(lesson),at=PP.WILDLANDS.stance(id);
          D.use();study.lesson.known=first;study.lesson.key=lesson;
          // 室内按一次 E，主角应先踏到对应工具跟前，不能站在房间中心直接学会。
          const early=!first&&PP.CIV.has(lesson)&&Math.hypot(f.q.u-at.u,f.q.v-at.v)>.064;
          let n=0;
          for(;n<480&&(f.mapGoal||f.auto);n++)D.tick(1/30);
          const gap=Math.hypot(f.q.u-at.u,f.q.v-at.v);
          Object.assign(study.lesson,{steps:n,gap,early,
            ok:PP.CIV.has(lesson)&&!early&&gap<.064&&!f.auto&&!f.mapGoal});
        }
      }
      function walk(x,y){
        for(let n=0;n<210;n++){
          const dx=x-f.q.u,dy=y-f.q.v;
          if(Math.hypot(dx,dy)<.176){
            f.keys.clear();steps.push(n);return;
          }
          f.yaw=Math.atan2(dy,dx);
          f.keys.add('f');D.tick(1/30);
          if(f.swim||f.crouch||D.blocked(f.q.u,f.q.v,f.q.z)||I.dest()!==id)break;
        }
        f.keys.clear();
        const {u,v,z}=f.q;
        failure={target:[x,y],at:{...f.q},swim:f.swim,crouch:f.crouch,contact:D.why(u,v,z)};
      }
      const path=W.roads(id).slice(1),last=path.at(-1);
      const [doorX,doorY]=last;
      for(const [x,y] of path){
        walk(x,y);
        if(failure)break;
        if(x===doorX&&y===doorY)await shoot('door',-Math.PI/2,.091);
        else if(x===path.at(-2)[0]&&y===path.at(-2)[1])await shoot('approach',Math.atan2(landmark.v-y,landmark.u-x),.124);
      }
      const {u,v}=landmark;
      if(!failure&&frames.includes('visit')){
        // 从门外瞄准真实网格。第一次按键只导航，自动停下后按原视线再取一次拾取号。
        const skill=I.localLesson(id),before=PP.CIV.has(skill);
        let remote;
        const sightings=[];
        for(const [x,y,z] of [[0,-2.113,3.753],[0,-1.372,9.887],[0,0,10.631],[1.61,2.683,5.716],[-2.221,0,6.17],[0,0,12.08]]){
          const dx=u+x-f.q.u,dy=v+y-f.q.v;
          const yaw=Math.atan2(dy,dx),pitch=Math.atan2((W.surfZ(id,u,v)+z-f.q.z-7.2)*.408,Math.hypot(dx,dy));
          f.aim=f.waitPick=null;PP.g3.cancelHover();
          const shot=await window.shootWild(f,yaw,pitch);
          const probe=D.hot();sightings.push(probe?.k||'-');
          if(probe?.k==='lmk'){shots.outside=shot;remote=probe;break;}
        }
        if(remote)D.use();
        const goal=!!f.mapGoal?.learn;
        let stopped=0,t=0;
        for(;t<800&&(f.mapGoal||f.auto);t++){
          D.tick(1/30);
          if(D.blocked(f.q.u,f.q.v,f.q.z)||f.swim||f.crouch)stopped++;
        }
        const untouched=PP.CIV.has(skill)===before;
        f.aim=f.waitPick=null;PP.g3.cancelHover();
        shots.arrival=await window.shootWild(f,f.yaw,f.pitch);
        const near=D.hot(),close=!PP.WILDLANDS.approach(id,f.q);
        let ready=near;
        if(frames.includes('benchView')&&goal&&!stopped&&close&&near?.k==='lmk'){
          const view=()=>{
            const c=D.camera(),hero=f._hero;
            return {species:f.p.d.species,eye:c.eye,yaw:c.yaw,pitch:c.pitch,fov:c.fov,
              bench:hero?.bench?.id,up:hero?.bench?.up,point:hero?.bench?.target};
          };
          shots.arrival.view=view();
          await new Promise(r=>setTimeout(r,654));
          f.aim=f.waitPick=null;PP.g3.cancelHover();
          shots.atBench=await window.shootWild(f,f.yaw,f.pitch);
          shots.atBench.view=view();
          ready=D.hot();
          const {arrival:a,atBench:b}=shots;
          study.benchView={ok:a.view.bench===id&&b.view.bench===id&&b.view.up>.99&&ready?.k==='lmk'&&
            a.yaw===b.yaw&&a.pitch===b.pitch&&Math.hypot(a.at.u-b.at.u,a.at.v-b.at.v)<.001,ready:ready?.label};
        }
        if(goal&&!stopped&&close&&near?.k==='lmk'&&ready?.k==='lmk')D.use();
        const learned=PP.CIV.has(skill);
        const ok=untouched&&goal&&!stopped&&!f.auto&&!f.mapGoal&&near?.k==='lmk'&&close&&learned;
        if(ok&&frames.includes('show')){
          // 首学使用了真实 E 键。野外完成态单独由纯推演写入测试页，便于同站位看清结果。
          await new Promise(r=>setTimeout(r,986));
          shots.demonstration=await window.shootWild(f,f.yaw,f.pitch);
          const F=PP.FIELDWORK,tests=F.sites(id);
          let s=F.make(id,Date.now()),n=0;
          for(;n<32&&!s.done;n++){
            const which=F.guide(id,s);
            if(!tests[which])break;
            s=F.resolve(tests[which],s,Date.now()).s;
          }
          if(!s.done)throw Error(id+' 推演未完成');
          (PP.econ.E().fieldwork||={})[id]=s;
          study.sample={ok:!!s.done,key:s.key,steps:n,a:s.a};
          await new Promise(r=>setTimeout(r,1764));
          shots.results=await window.shootWild(f,f.yaw,f.pitch);
          shots.resultsWide=await window.shootWild(f,-Math.PI/2,-.211);
        }
        study.visit={ok,sightings,initial:[doorX,doorY],remote:remote?.label,goal,untouched,t,stopped,near:near?.label,close,learned};
      }
      if(!failure)walk(u,v+1.8);
      if(!failure){
        await shoot('table',-Math.PI/2,-.423);
        walk(u,v);
      }
      if(!failure){
        await shoot('room',-Math.PI/2-.54,-.34);
        if(id==='antarctic')await shoot('chart',-Math.PI/2,.132);
        await shoot('bench',-Math.PI/2,-.519);
        await shoot('side',-Math.PI/2+.72,-.309);
        if(frames.includes('stove')&&(id==='forest'||id==='snow')){
          // 熏房中央只能看见灶侧。沿桌前走到真实的添柴位置，分别看炉排与锅中。
          if(id==='forest')walk(u+1.37,v+1.811);
          // 松开前进键后尚有自然制动，先让角色自行站稳，再比两次取景时的位置。
          const before={...f.q};
          for(let j=0;j<28;j++)D.tick(1/60);
          const brake=Math.hypot(before.u-f.q.u,before.v-f.q.v);
          if(brake>.242||D.blocked(f.q.u,f.q.v,f.q.z))throw Error(id+' 炉前没有正常站稳 '+brake);
          const look=async(key,x,y,z)=>{
            const dx=u+x-f.q.u,dy=v+y-f.q.v,dz=W.surfZ(id,u,v)+z-D.camera().eye[2];
            shots[key]=await window.shootWild(f,Math.atan2(dy,dx),Math.atan2(dz*.408,Math.hypot(dx,dy)));
          };
          if(id==='forest'){
            await look('stove',2.397,-.119,1.887);
            await look('simmer',2.129,-.502,4.642);
          }else{
            await look('stove',-1.87,-.29,1.912);
            await look('simmer',1.517,-2.061,4.928);
          }
          const drift=Math.hypot(shots.stove.at.u-shots.simmer.at.u,shots.stove.at.v-shots.simmer.at.v);
          if(drift>.001)throw Error(id+' 靠近暖炉后位置发生漂移 '+drift);
          study.stove={ok:brake<=.242&&drift<=.001,brake,drift};
          if(id==='forest')walk(u,v);
        }
        await shoot('loft',-Math.PI/2,.718);
        await shoot('return',Math.PI/2,-.23);
        if(!frames.length||frames.includes('learn'))await workshopUse();
        walk(doorX,doorY);
      }
      // 在可站立的树侧补一张近距仰视和一张树根。只用独立机位检查细节，和入室实走分开记账。
      if(!failure&&(frames.includes('close')||frames.includes('twigs'))){
        const focus={forest:'oak',jungle:'jungle',coffee:'jungle',savanna:'acacia',
          mountain:'pine',snow:'pine',academy:'oak',lake:'oak',desert:'cactus',beach:'palm',sea:'palm'}[id];
        const grove=W.trees(id).map(([x,y,form,z],index)=>{
          const camera=Math.abs(Math.hypot(x-24,y-43.5)-7);
          const priority=focus&&form!==focus?29:0;
          return {x,y,z,form,index,score:camera+priority};
        }).sort((a,b)=>a.score-b.score).slice(0,6);
        tree:for(const {x,y,z,form,index} of grove){
          const cpu=D.cpu(),pk=W.PK.tree+index;
          let high=z;
          for(let i=0;i<cpu.m.length;i++){
            if(Math.floor(cpu.m[i]/32)===pk)high=Math.max(high,cpu.p[i*3+2]);
          }
          const heading=Math.atan2(spawn.v-y,spawn.u-x);
          for(let j=0;j<14;j++){
            const a=heading+2.399*j,r=j<6?2.352:3.73;
            const u=x+r*Math.cos(a),v=y+r*Math.sin(a);
            if(!W.inside(u,v,.591,id))continue;
            const step=D.surf(u,v,W.surfZ(id,u,v)+.267);
            if(!Number.isFinite(step.z)||step.z<(W.B[id].wl??-100)+.39||D.blocked(u,v,step.z))continue;
            Object.assign(f.q,{u,v,z:step.z,lv:1});
            Object.assign(f,{swim:false,under:false,vz:0,air:false,crouch:false,glide:false,auto:null});
            f.keys.clear();D.tick(1/60);
            if(f.swim||D.blocked(f.q.u,f.q.v,f.q.z))continue;
            const yaw=Math.atan2(y-f.q.v,x-f.q.u),aim=z+.809*(high-z);
            const pitch=height=>Math.min(1.337,Math.max(-1.1,Math.atan2((height-f.q.z-7.2)*.408,r)));
            if(frames.includes('twigs')){
              const count=()=>{
                const m=W.dyn(id,{player:f.q,t:43.81,season:PP.season()}),points=[];
                for(let l=0;l<m.m.length;l++)if(Math.floor(m.m[l]/32)===pk)points.push(m.p.slice(l*3,l*3+3));
                return points;
              };
              const points=count();if(!points.length)continue;
              const [qx,qy,qz]=points[Math.floor(points.length*.253)],U=qx-f.q.u,V=qy-f.q.v;
              const a=Math.atan2(V,U),b=Math.atan2((qz-f.q.z-7.2)*.408,Math.hypot(U,V));
              f.waitPick=f.aim=null;PP.g3.cancelHover();
              const before=await window.shootWild(f,a,b),label=D.hot();
              if(label?.k!=='trail'||label.i!==index||label.lamp)continue;
              shots.branch=before;
              PP.worldTime?.flush();
              const econ=PP.econ.E(),fuel=econ.fort.fuel=46;
              D.use();
              const time=econ.branchTimes?.[id+'.'+index];
              // 生火在拾取时也会结算。允许取样间隔的一小段燃耗，要求始终准确记录拾取时间。
              if(!time||Math.abs(econ.fort.fuel-fuel-4)>.01)throw Error(id+' 干枝未增加存量 '+JSON.stringify({time,fuel:econ.fort.fuel,label,index}));
              f.waitPick=f.aim=null;PP.g3.cancelHover();
              const gesture=f.twig;
              if(!gesture||gesture.id!==id||gesture.i!==index||!gesture.center.every(Number.isFinite))throw Error(id+' 地面拾取点缺失');
              // 与野外手艺测试相同，真正使用后只移动这一次动作的采样时间。
              for(const [key,time] of [['reach',.228],['contact',.306],['lifted',.618],['held',.728],['putAway',.794],['picked',1.1]]){
                gesture.t0=performance.now()-time*gesture.dur;
                shots[key]=await window.shootWild(f,a,b);
              }
              const amount=count().length,empty=D.hotFromId(pk);
              if(amount||empty?.label!=='树下暂时没有干枝')throw Error(id+' 干枝库存与提示不同步');
              D.use();if(Math.abs(econ.fort.fuel-fuel-4)>.02||econ.branchTimes[id+'.'+index]!==time)throw Error(id+' 拾取重复增加存量');
              econ.branchTimes[id+'.'+index]=Date.now()-1800001;
              if(!count().length||D.hotFromId(pk).label!==label.label)throw Error(id+' 休眠后干枝未恢复');
              shots.restored=await window.shootWild(f,a,b);
              study.wood={ok:true,id,index,pk,anchor:gesture.center,label:label.label,empty:empty.label,fuel:econ.fort.fuel,vertices:points.length};
            }
            shots.close=await window.shootWild(f,yaw,pitch(aim));
            shots.foot=await window.shootWild(f,yaw,pitch(z+1.41));
            shots.close.tree={x,y,z,form,index,high};break tree;
          }
        }
        if(frames.includes('twigs')&&!study.wood)failure={id,tree:'未能瞄准和拾取干枝'};
      }
      // survey 另取钓场、瀑布与石岸机位。真实步行前面已单独核验，机位用来检视形体接缝。
      if(!failure&&frames.includes('survey')){
        const cameras={
          jungle:[['east',43.12,14.15,1.1781,-.64312],['upper',43.12,14.15,1.005,-.163],
            ['mid',22.12,25.15,4.31969,-.46],['west',1.97,28.6,-2.272,-.401]],
          sea:[['karst',22.12,14.15,3.92699,-.78238],['reef',22.12,14.15,4.139,-.217]],
          beach:[['shore',22.12,16.15,-.459,-.281],['west',16.12,14.15,3.28,-.168]],
          lake:[['east',30.24,18.68,2.994,-.271],['west',12.89,18.15,.171,-.326]]
        };
        for(const [name,x,y,yaw,pitch] of cameras[id]||[]){
          Object.assign(f.q,{u:x,v:y,z:W.surfZ(id,x,y)+.1,lv:1});
          Object.assign(f,{swim:false,under:false,vz:0,air:false,yaw,pitch});
          f.keys.clear();D.tick(1/60);
          shots[name]=await window.shootWild(f,yaw,pitch);
        }
      }
      const underpass=[];
      if(!failure&&frames.includes('arch')){
        const arch=passages[id];
        if(arch){
          const [x,y,a]=arch,yaw=a-Math.PI/2;
          const start=[x-Math.sin(a)*4.8,y+Math.cos(a)*4.8];
          const surface=D.surf(start[0],start[1],W.surfZ(id,...start)+.26);
          Object.assign(f.q,{u:start[0],v:start[1],z:surface.z,lv:1});
          Object.assign(f,{swim:false,under:false,vz:0,air:false,crouch:false,glide:false,auto:null,yaw});
          f.keys.clear();D.tick(1/60);
          shots.arch=await window.shootWild(f,yaw,.249);
          for(const v of [1.8,0,-1.7,-4.1]){
            walk(x-Math.sin(a)*v,y+Math.cos(a)*v);
            underpass.push({u:f.q.u,v:f.q.v,z:f.q.z,contact:D.why(f.q.u,f.q.v,f.q.z)});
            if(failure)break;
            if(v===0)shots.archRoof=await window.shootWild(f,yaw+.369,1.13);
          }
          if(!failure)shots.archReturn=await window.shootWild(f,yaw+Math.PI,.247);
        }
      }
      // 水下检查单独重置到水面起点。真正下潜依靠按键，随后朝水道深处游近。
      // 从真实水道看向两个贝砂点。只在专门的近照模式使用，游泳回归仍从岸上出发。
      if(!failure&&id==='sea'&&frames.includes('sand')){
        for(const [place,x,y] of [['south',13.89,39.62],['north',7.15,13.58]]){
          const bed=W.surfZ(id,x,y);
          for(const [i,azimuth] of [.49,1.933,3.793,5.916].entries()){
            let got=false;
            // 有些方向正好落在高滩或背后的壁龛。只在水道内向最近的可游角度调整。
            around:for(const turn of [0,.172,-.172,.36,-.36,.62,-.62,.97,-.97,1.2,-1.2])
              for(const distance of [1.74,2.2,1.43,2.76,1.08,.841]){
              const angle=azimuth+turn;
              const u=x+distance*Math.cos(angle),v=y+distance*Math.sin(angle);
              const water=D.waterAt(u,v);
              if(!water)continue;
              const level=D.surf(u,v,water.z-1.52);
              const z=Math.min(water.z-1.69,Math.max(level.z+.651,bed+1.57));
              if(!Number.isFinite(level.z)||level.z>z-.127||D.bodyHits(u,v,z,1.3))continue;
              Object.assign(f.q,{u,v,z,lv:1});
              Object.assign(f,{swim:true,under:true,air:false,waterPose:null,eyeH:null,vz:0,safe:null});
              const yaw=Math.atan2(y-v,x-u),pitch=Math.atan2(bed-z-.67,distance*2.45);
              shots[place+i]=await window.shootWild(f,yaw,pitch);
              got=true;break around;
            }
            if(!got)throw Error('未能从水道接近贝砂 '+place+i);
          }
        }
      }
      const water={lake:[22,25.56,.7,-1.57,-.19],beach:[26,7.22,.64,-1.57,-.31],sea:[9.24,14.11,.59,-1.446,-.22]}[id];
      if(!failure&&water&&frames.includes('dive')){
        const [x,y,ratio,yaw,pitch]=water,level=W.B[id].wl;
        Object.assign(f.q,{u:x,v:y,z:level-.56,lv:1});
        Object.assign(f,{swim:true,under:false,vz:0,air:false,yaw,pitch});
        f.keys.add('sink');
        const target=level-(level-W.surfZ(id,x,y))*ratio;
        for(let j=0;j<19&&f.q.z>target;j++)D.tick(1/60);
        f.keys.add('f');
        for(let j=0;j<4;j++)D.tick(1/60);
        f.keys.clear();
        if(!f.swim||!f.under||Math.hypot(f.q.u-x,f.q.v-y)<.12)throw Error(id+' 未能下潜游向水道');
        await shoot('dive',yaw,pitch);
      }
      if(!failure&&id==='lake'&&frames.includes('pierFoot')){
        for(const [tag,x,y,z,pitch]of [['waterline',21.18,24.58,-.51,-.066],
          ['strut',20.36,23.27,-2.65,.053],['toe',19.76,24.551,-3.732,-.218]]){
          const yaw=Math.atan2(25-y,18.66-x);
          Object.assign(f.q,{u:x,v:y,z,lv:1});
          Object.assign(f,{swim:true,under:z< -1,air:false,glide:false,vz:0,yaw,pitch});
          for(let j=0;j<3;j++)D.tick(1/60);
          if(!f.swim||!!f.under!==(z< -1)||D.bodyHits(f.q.u,f.q.v,f.q.z))throw Error('栈桥外的游泳位受阻 '+tag);
          shots[tag]=await window.shootWild(f,yaw,pitch);
        }
      }
      const passage=[];
      // 从可站立的浅岸开始。沿水道下潜、穿过主景、转身、上浮，最后从陆地回望水面。
      // 途中只用实际的前进、上浮和下潜键。每一段都记录末端状态与穿过实心体素的次数。
      if(!failure&&water&&frames.includes('swim')){
        const routes={
          lake:[
            [22,30.47,0],[22,26.775,.45],[22,24.94,2.7],[22.11,22.368,4.21],
            [21.88,19.94,5.49],[21.59,18.117,4.471],[21.66,20.21,3.949],
            [22.11,24.461,3.077],[22.19,26.86,.41],[22.19,30.63,0]
          ],
          beach:[
            [26,17.9,0],[26,10.62,.42],[26,8.051,1.321],[26.14,6.873,1.86],
            [25.83,5.07,2.22],[25.48,3.28,2.839],[25.69,4.99,2.579],
            [26.27,7.48,1.41],[26.07,9.11,.409],[26,17.9,0]
          ],
          sea:[
            [17.85,17.86,0],[14.681,14.659,.42],[12.712,12.76,1.342],[10.37,11.19,2.764],
            [9.665,9.657,4.13],[9.473,7.17,5.781],[9.273,5.014,5.489],
            [9.54,8.12,5.519],[10.113,10.717,3.233],[12.925,12.877,1.386],
            [14.061,14.069,.41],[17.686,17.784,0]
          ]
        };
        const route=routes[id],[u,v]=route[0],level=W.B[id].wl;
        const ground=D.surf(u,v,W.surfZ(id,u,v)+.25);
        if(!Number.isFinite(ground.z))throw Error(id+' 起始岸面不存在');
        Object.assign(f.q,{u,v,z:ground.z,lv:1});
        Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,crouch:false,glide:false});
        f.keys.clear();D.tick(1/60);
        let submerged=0,landed=0,swam=0;
        const burst=frames.includes('stroke'),strokes=new Map();
        let frameNo=0;
        for(let j=0;j<route.length;j++){
          const [x,y,depth]=route[j],name='swim'+String(j).padStart(2,'0');
          let n=0,contacts=0,motion=0;
          const last=j===route.length-1;
          for(;j&&n<300;n++){
            const dx=x-f.q.u,dy=y-f.q.v,d=Math.hypot(dx,dy);
            const dz=level-depth-f.q.z;
            if(d<.118&&(depth<1||f.swim&&Math.abs(dz)<.221))break;
            f.keys.clear();
            if(d>=.118){
              f.yaw=Math.atan2(dy,dx);f.keys.add('f');
            }
            if(f.swim){
              if(depth<.71)f.keys.add('up');
              else f.keys.add(f.vz<Math.min(9,Math.max(-9,dz*8))?'up':'sink');
            }
            const before={...f.q};
            D.tick(1/60);
            if(burst){
              frameNo++;
              const key=f.swim?(f.under?'dive':submerged?'rise':'float'):submerged&&!f.air?'land':null;
              if(key&&!strokes.has(key))strokes.set(key,frameNo);
              const active=[];
              for(const [kind,start]of strokes)if(frameNo-start<4)active.push(kind);
              if(active.length){
                const tag='stroke-'+String(frameNo).padStart(3,'0');
                shots[tag]={...window.strokeWild(f),frameNo,active};
              }
            }
            motion+=Math.hypot(f.q.u-before.u,f.q.v-before.v,(f.q.z-before.z)*.408);
            if(f.swim){
              swam++;
              if(f.under)submerged++;
              if(D.bodyHits(f.q.u,f.q.v,f.q.z))contacts++;
            }else if(submerged&&!f.air)landed++;
          }
          f.keys.clear();
          const next=route[last?0:j+1],yaw=last?Math.atan2(route[2][1]-y,route[2][0]-x):Math.atan2(next[1]-y,next[0]-x);
          const pitch=f.swim?depth<1?-.22:j>=4?-.083:-.191:-.439;
          const tap=async (label,a,b)=>{
            if(!frames.includes('still'))shots[label]=await window.shootWild(f,a,b);
          };
          await tap(name,yaw,pitch);
          if(frames.includes('turn')&&(j===0||j===4)){
            const base=f.yaw,under=!!f.under;
            for(let i=0;i<28;i++){
              const dir=i<7||i>=21?-1:1,before=f.yaw;
              f.keys.clear();f.keys.add(dir>0?'tr':'tl');
              D.tick(1/24);
              const hit=(f.swim?D.bodyHits:D.blocked)(f.q.u,f.q.v,f.q.z);
              if(Math.abs(f.yaw-before-dir*.1)>.002||under!==!!f.under||hit)
                throw Error(id+' 转向时失去视角或碰撞，路点 '+j+'，帧 '+i);
              f.keys.clear();
              const tag=(j?'reef':'sand')+'-turn-'+String(i).padStart(2,'0');
              shots[tag]=window.strokeWild(f,true);
            }
            f.keys.clear();
            if(Math.abs(f.yaw-base)>.002||under!==(j===4))throw Error(id+' 回看没有回到起初方向或高度 '+[j,base,f.yaw,under]);
          }
          if(frames.includes('pan')&&(j===3||j===4||j===5)){
            await tap(name+'-L',yaw-1.121,pitch-.185);await tap(name+'-R',yaw+1.121,pitch-.185);
          }
          passage.push({j,n,contacts,motion,swam,submerged,landed,at:{...f.q},swim:f.swim,under:f.under});
          if(n===300||contacts||I.dest()!==id||last&&(!swam||!submerged||!landed||f.swim||f.air)){
            failure={id,target:route[j],passage:passage.at(-1),contact:D.why(f.q.u,f.q.v,f.q.z)};
            break;
          }
        }
        if(!failure&&burst)for(const kind of ['float','dive','rise','land']){
          const run=Object.values(shots).filter(s=>Array.isArray(s.active)&&s.active.includes(kind));
          if(run.length!==4||run.some((s,i)=>s.frameNo!==run[0].frameNo+i)){
            failure={id,kind,strokes:run.map(s=>s.frameNo),reason:'水陆交界连续帧缺失'};
            break;
          }
        }
      }
      const lamps=[];
      if(!failure&&frames.includes('lamps')){
        const map=document.createElement('canvas');
        map.width=PP.G.W;map.height=PP.G.H;
        const ctx=map.getContext('2d');
        D.nav();
        for(const [i,[u,v]] of W.lamps(id).entries()){
          const pk=W.PK.lamp+i;
          D.mapToggle();D.mapRender(ctx,map.width,map.height);
          const state=D.mapState(),link=state.links.find(l=>l.p.u===u&&l.p.v===v);
          if(link)D.mapClick(link.x+26,link.y+11);
          else D.mapClick(state.r.X(u),state.r.Y(v));
          let blocked=0,t=0;
          for(;t<1200&&(f.mapGoal||f.auto);t++){
            D.tick(1/30);
            if(D.blocked(f.q.u,f.q.v,f.q.z))blocked++;
          }
          const dist=Math.hypot(u-f.q.u,v-f.q.v),yaw=Math.atan2(v-f.q.v,u-f.q.u);
          const pitch=Math.atan2((W.surfZ(id,u,v)+3.711-f.q.z-7.21)*.408,dist);
          const target=D.hotFromId(pk),mask=()=>PP.econ.E().trailLights?.[id]||0;
          const number=mask();
          let gpu=false,hot;
          for(let j=0;j<3&&!gpu;j++){
            f.aim=null;f.waitPick=null;PP.g3.cancelHover();
            await window.shootWild(f,yaw,pitch);
            hot=D.hot();gpu=!!(hot?.k==='trail'&&hot.lamp&&hot.i===i&&hot.id===id);
          }
          if(gpu&&frames.includes('emblems'))shots['lamp-'+i+'-before']=await window.shootWild(f,yaw,pitch+.267);
          if(gpu)I.click(hot);
          const toggled=mask()===(number^(1<<i));
          if(toggled){
            if(frames.includes('emblems'))shots['lamp-'+i+'-after']=await window.shootWild(f,yaw,pitch+.267);
            I.click(D.hotFromId(pk));
          }
          const ok=!D.mapState()&&!blocked&&!f.swim&&!f.auto&&!f.mapGoal&&target?.lamp&&gpu&&toggled&&mask()===number;
          lamps.push({i,steps:t,blocked,at:[f.q.u,f.q.v],dist,gpu,toggled,ok});
          if(!ok){
            failure={id,lamp:i,got:hot?.k,details:lamps.at(-1)};
            break;
          }
        }
      }
      const missed=Object.entries(study).filter(([,hit])=>!hit.ok).map(([k])=>k);
      if(missed.length&&!failure)failure={id,missed,study};
      return {id,steps,shots,lamps,paint,underpass,passage,study,failure,triangles:D.cpu().p.length/9};
    },{id,passages,frames:out?frames.split(','):[]});
    for(const [name,shot] of Object.entries(row.shots)){
      fs.writeFileSync(path.join(out,id+'-'+name+(shot.jpeg?'.jpg':'.png')),Buffer.from(shot.png,'base64'));
      delete shot.png;
    }
    console.log(id,row.triangles,row.steps.join('/'),row.failure||'通过');
    rows.push(row);
  }
  const failures=rows.filter(r=>r.failure);
  if(out)fs.writeFileSync(path.join(out,'walk.json'),JSON.stringify({driver,width,height,season,phase,rows},null,2));
  if(failures.length)throw Error('工坊通行检查未通过 '+failures.map(r=>r.id).join('、'));
  return {driver,islands:rows.length,study:rows.filter(r=>r.study.lesson?.ok||r.study.visit?.ok).length,steps:rows.flatMap(r=>r.steps).reduce((a,b)=>a+b,0),lamps:rows.flatMap(r=>r.lamps).filter(l=>l.ok).length,submerged:rows.reduce((n,r)=>n+(r.passage.at(-1)?.submerged||0),0),shots:rows.reduce((n,r)=>n+Object.keys(r.shots).length,0)};
}
// 从三角面建水下空间索引。逐帧取实际 D.dyn 的位置与朝向，同时检查头、腹、尾三处净空。
// 鱼体大小采用角色的近似截面，软珊瑚和摇曳的带草允许穿过。
function diveIndex(m,reefMat,wl,hard=null){
  const buckets=new Map(),get=(x,y,z)=>(x*97+y)*97+z;
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const p=m.p,point=i=>[p[i],p[i+1],p[i+2]*.408];
  for(let i=0;i<p.length;i+=9){
    if(Math.min(p[i+2],p[i+5],p[i+8])>wl+.04)continue;
    if(hard&&!hard.has(m.m[i/3]&31))continue;
    if(m.w[i/3]>0&&m.m[i/3]%32!==reefMat)continue;
    const vertices=[point(i),point(i+3),point(i+6)];
    const edges=vertices.map((v,k)=>sub(vertices[(k+1)%3],v));
    const normal=cross(edges[0],edges[1]),n2=dot(normal,normal);
    if(n2<1e-13)continue;
    const tri={vertices,edges,normal,n2,offset:i};
    const lo=[0,1,2].map(k=>Math.floor(Math.min(...vertices.map(v=>v[k]))-.231));
    const hi=[0,1,2].map(k=>Math.floor(Math.max(...vertices.map(v=>v[k]))+.231));
    for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){
      const key=get(x,y,z);
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key).push(tri);
    }
  }
  return (x,y,z,r)=>{
    const point=[x,y,z],list=buckets.get(get(Math.floor(x),Math.floor(y),Math.floor(z)));
    let best=r*r,hit;
    if(list)for(const tri of list){
      const {vertices,edges,normal,n2}=tri;
      const signed=dot(sub(point,vertices[0]),normal),d=signed*signed/n2;
      if(d>=best)continue;
      let inside=true;
      for(let k=0;k<3;k++){
        const delta=sub(point,vertices[k]),edge=edges[k];
        if(dot(cross(edge,delta),normal)>=0)continue;
        inside=false;
        const t=Math.min(1,Math.max(0,dot(delta,edge)/dot(edge,edge)));
        const w=sub(delta,edge.map(n=>n*t)),candidate=dot(w,w);
        if(candidate<best){best=candidate;hit=tri;}
      }
      if(inside&&d<best){best=d;hit=tri;}
    }
    if(hit)return {at:hit.offset,d:Math.sqrt(best),p:hit.vertices[0]};
  };
}
function checkDives(env){
  const PP=env.window.PP,D=PP.DEST;
  const list=which==='all'?D.LIST.filter(id=>!D.local(id)&&D.habitat(id)):which.split(',');
  const totals=[];
  for(const id of list){
    const center=D.habitat(id),wl=D.B[id].wl;
    if(!center)throw Error(id+' 缺少水下起点');
    const h=(x,y)=>D.surfZ(id,x,y),floor=(x,y)=>{
      const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
      return (1-Math.max(a,b))*h(u,v)+Math.min(a,b)*h(u+1,v+1)+Math.abs(a-b)*(a>b?h(u+1,v):h(u,v+1));
    };
    const waterSeason=['winter','spring','summer','autumn'].includes(frames)?frames:'summer';
    // 潜水地貌之外也要检查伸入水下的海岸岩柱、河床和潮间带生物。
    const m=D.build(id,{season:waterSeason,snow:waterSeason==='winter'});
    const probe=diveIndex(m,['coral','long'].includes(size)?PP.g3.MAT.flat:undefined,wl);
    const duration=size==='long'?201:63,step=size==='long'?.083:.147;
    let count=0,missing=0,hits=0,pair=10,above=10,under=10,sample,t;
    const fish=[],aqua=PP.AQUA,M=PP.g3.MAT;
    const land=D.B[id].fauna.includes('crab')&&diveIndex(m,undefined,wl+1.56,
      new Set([M.rock,M.stone,M.pstone,M.bark,M.plank,M.pplank,M.metal]));
    const bottom=id==='lake'?diveIndex(m,PP.g3.MAT.flat,wl,new Set(Object.values(M).filter(c=>c!==M.lake))):probe;
    // 前肢划水与背甲的轮廓半径不同，外缘要独立检查；鸭身接触水面，排除实际水面三角形。
    const probes={
      turtle:[[0,0,0,.217],[.328,0,0,.147],[-.256,0,0,.146],[0,.379,0,.098],[0,-.379,0,.098]],
      jelly:[[0,0,0,.219],[0,0,-.281,.137],[0,0,-.465,.105]],
      duckM:[[0,0,0,.19]],duckF:[[0,0,0,.19]]
    };
    let crabs=0,crabFrame=0,others=0,schoolFrame=0;
    PP.AQUA={put(m,species,x,y,z,a,size,pose){
      if(probes[species]){
        schoolFrame++;others++;
        if(!pose.lod)throw Error('近水动物退回低精度 '+species);
        const dy=Math.sin(a),dx=Math.cos(a);
        for(const [offset,[u,v,w,r]]of probes[species].entries()){
          const hit=bottom(x+(u*dx-v*dy)*size,y+(u*dy+v*dx)*size,z*.408+w*size,r*size);
          if(!hit)continue;
          hits++;
          if(!sample)sample={id,t,x,y,z,species,offset,hit};
          break;
        }
        return;
      }
      if(species==='crab'&&land){
        // 取实际动态提交的步幅、转向和身体高度。沿足端与螯尖一共采 29 个截面，
        // 独立核对硬石与木头的实绘三角面，避免只检查路线中心。
        crabs++;crabFrame++;
        for(let j=0;j<29;j++){
          const b=a+j*Math.PI/7,d=(j<14?.458:j<28?.231:0)*size;
          const r=(j<14?.126:.153)*size,q=z*.408+(j<14?.141:.166)*size;
          const hit=land(x+d*Math.cos(b),y+d*Math.sin(b),q,r);
          if(hit){
            hits++;
            if(!sample)sample={id,t,x,y,z,species,offset:j,hit};
          }
        }
        return;
      }
      if(!['reef','puffer','mackerel','snapper','carp','crucian','minnow','medaka','yellowcat','bitterling','grass','catfish'].includes(species))return;
      if(pose.lod!==1)throw Error('近景鱼模型退回轮廓 '+id+' '+species);
      under=Math.min(under,wl-z);above=Math.min(above,z-floor(x,y),z-h(x,y));
      for(const p of fish)pair=Math.min(pair,Math.hypot(p.x-x,p.y-y,(p.z-z)*.408)-.5*(size+p.size));
      fish.push({x,y,z,size,species});
      for(const [offset,r] of [[-.327,.096],[.012,.194],[.327,.147]]){
        const d=offset*size,u=x+d*Math.cos(a)*Math.cos(pose.pitch),v=y+d*Math.sin(a)*Math.cos(pose.pitch);
        const q=z*.408+d*Math.sin(pose.pitch),hit=probe(u,v,q,size*r);
        if(hit){
          hits++;
          if(!sample)sample={id,t,x,y,z,species,offset,hit};
        }
      }
      count++;
    }};
    try{
      for(t=0;t<duration;t+=step){
        fish.length=0;crabFrame=0;schoolFrame=0;
        const phase=['day','dusk','night','dawn'][Math.floor(t*4/duration)];
        D.dyn(id,{t,phase,season:waterSeason});
        const night=phase==='night',day=phase==='day',early=['spring','summer'].includes(waterSeason);
        const expected=id==='lake'?{minnow:day?15:0,medaka:(day?5:20)+(waterSeason==='autumn'?4:0),
          bitterling:early?4:0,grass:!night&&['summer','autumn'].includes(waterSeason)?1:0,
          catfish:night?1:0,yellowcat:night?6:0,crucian:night?6:12,carp:4}:
          {mackerel:id==='sea'?9:7,reef:id==='sea'?13:0,snapper:id==='sea'?7:3,puffer:waterSeason==='summer'?1:0};
        if(fish.length!==Object.values(expected).reduce((a,b)=>a+b,0)||land&&crabFrame!==5||
          schoolFrame!==(id==='lake'?2:id==='sea'?3:0)||
          Object.entries(expected).some(([name,n])=>fish.filter(q=>q.species===name).length!==n))missing++;
      }
    }finally{PP.AQUA=aqua;}
    if(sample)console.log('首处穿插',sample);
    totals.push({id,count,crabs,others,missing,hits,pair,above,under,triangles:m.p.length/9});
  }
  console.table(totals);
  if(totals.some(r=>r.hits||r.missing||r.pair<0||r.under<.3||r.above<.45))throw Error('鱼群水深或岸蟹、游鱼的避让不足');
  console.log('水下地标与鱼群净空通过，'+totals.reduce((n,r)=>n+r.count,0)+' 尾样本。');
}

// 分片线性地面和三角面之间的最高点，要么在边与网格线的交点，要么在投影内部的格点。
function terrainPoints(p,j,sample){
  for(let i=0;i<3;i++){
    const a=j+3*i,b=j+3*((i+1)%3),x=p[a],y=p[a+1],z=p[a+2];
    const dx=p[b]-x,dy=p[b+1]-y,dz=p[b+2]-z;
    sample(x,y,z);
    for(const [q,d]of [[x,dx],[y,dy],[x-y,dx-dy]]){
      const to=q+d;
      for(let n=Math.floor(Math.min(q,to))+1;n<Math.max(q,to);n++){
        const t=(n-q)/d;
        sample(x+t*dx,y+t*dy,z+t*dz);
      }
    }
  }
  const ax=p[j],ay=p[j+1],az=p[j+2],dx=p[j+3]-ax,dy=p[j+4]-ay,bx=p[j+6]-ax,by=p[j+7]-ay;
  const det=dx*by-dy*bx;
  if(Math.abs(det)<1e-11)return;
  for(let x=Math.ceil(ax+Math.min(0,dx,bx));x<=ax+Math.max(0,dx,bx);x++)
    for(let y=Math.ceil(ay+Math.min(0,dy,by));y<=ay+Math.max(0,dy,by);y++){
      const a=((x-ax)*by-(y-ay)*bx)/det,b=((y-ay)*dx-(x-ax)*dy)/det;
      if(a>=0&&b>=0&&a+b<=1)sample(x,y,az+a*(p[j+5]-az)+b*(p[j+8]-az));
    }
}

// 只承认本盏灯生成的砂脊或雪裙。逐面检查脚底相交、外沿落地、离地高度和半径。
// 不能用灯心标高代替外缘地表，坡上半格内地表本身就可能超过灯柱的预留高度。
function checkLampFeet(id,mesh,site,marks,D,M){
  const {face,touches}=require('./surface-contact.cjs'),assert=require('node:assert/strict');
  const sand=id==='desert',n=['snow','antarctic','desert'].includes(id)||
    (size==='winter'&&['forest','mountain'].includes(id))?site.lamps.length:0;
  assert.equal(marks.length,n,id+' 灯脚附属物漏测或重复');
  if(!n)return [];
  const {p}=mesh,bases=marks.map(()=>[]),result=[];
  for(let j=0;j<p.length;j+=9){
    const k=(mesh.m[j/3]>>5)-D.PK.lamp;
    if(k<0||k>=n)continue;
    const [u,v]=site.lamps[k];
    if(Math.min(p[j+2],p[j+5],p[j+8])<site.floor(u,v)+1.153)bases[k].push(face(p,j));
  }
  for(const [i,[k,start,end,mat]]of marks.entries()){
    assert.ok(k===i&&end>start&&mat===(sand?M.soil:M.snow),id+' 灯脚标错');
    const [u,v]=site.lamps[k];
    let radius=0,height=-Infinity,outer=-Infinity,ground=0,contact=0,minimum=Infinity;
    const sample=(x,y,z)=>{
      const r=Math.hypot(x-u,y-v),h=z-site.floor(x,y);
      radius=Math.max(radius,r);height=Math.max(height,h);minimum=Math.min(minimum,r);
      if(r>.53)outer=Math.max(outer,h);
      if(r>.376&&h<=0)ground++;
    };
    for(let j=start;j<end;j+=9){
      assert.equal(mesh.m[j/3],mat,id+' 灯座下的沙雪不该附带拾取号');
      const a=face(p,j);
      if(bases[k].some(b=>a.x<=b.X&&a.X>=b.x&&a.y<=b.Y&&a.Y>=b.y&&a.z<=b.Z&&a.Z>=b.z&&touches(a,b,0)))contact++;
      terrainPoints(p,j,sample);
    }
    const ok=Number.isFinite(height)&&radius<=(sand?1.192:1.431)&&height<=(sand?.233:.429)&&
      minimum<.253&&outer<.279&&ground>0&&contact>0;
    console.log(id+' 灯脚 '+k,JSON.stringify({radius,height,minimum,outer,ground,contact,ok}));
    assert.ok(ok,id+' 灯脚 '+k+' 积雪或砂脊脱离地面、灯座或越界');
    result.push({u,v,start,end,mat});
  }
  return result;
}

// 检查的是实绘岩壁与工坊室内、门前落脚点，不把斜坡高差误当成一根圆柱。
// 房间采用与室内灯相同的半宽和半深。冰屋、天文台以多条横条逼近圆形平面。
function checkSites(env){
  const {window:{PP}}=env,D=PP.DEST,W=PP.WILDLANDS,M=PP.g3.MAT;
  const list=which==='all'?D.LIST.filter(id=>!D.local(id)&&!D.B[id].country):which.split(',');
  const solids=[M.bark,M.rock,M.snow,M.pice],rows=[],faults=[],springs=PP.SPRINGS;
  let range,site,marks,cuts,observed,layers;
  const capture=(name)=>(m,...args)=>{
    const begin=m.p.length;
    if(m!==observed){
      // 部分岛在最后剔除了完全埋入地下的面，后续所有树冠和地面范围都需换到最终下标。
      observed=m;
      const trim=m.firTrim;
      m.firTrim=j=>{cuts.push(j*3);trim?.call(m,j);};
    }
    if(name==='ground')args[2]={...args[2],lampFoot:(...a)=>marks.push(a),pathLayer:(...a)=>layers.push(a)};
    W[name](m,...args);
    range.push([begin,m.p.length]);
    if(name==='ground')site=args[2];
  };
  PP.WILDLANDS={...W,ground:capture('ground'),tree:capture('tree'),dive:capture('dive')};
  if(springs)PP.SPRINGS={...springs,grow(m,...args){
    const start=m.p.length;
    springs.grow(m,...args);
    range.push([start,m.p.length,true]);
  }};
  // 先用包围盒剔除绝大多数候选。最后将实际三角面按六个半空间一一裁切。
  function intersects(tri,box){
    let list=tri;
    for(let k=0;k<6&&list.length;k++){
      const axis=k>>1,dir=k%2?1:-1,next=[];
      let a=list.at(-1),x=dir*(a[axis]-box[k]);
      for(const b of list){
        const y=dir*(b[axis]-box[k]);
        if((x<0)!==(y<0)){
          const f=x/(x-y);
          next.push(a.map((v,i)=>v+(b[i]-v)*f));
        }
        if(y<0)next.push(b);
        a=b;x=y;
      }
      list=next;
    }
    return list.length>0;
  }
  try{
    for(const id of list){
      if(!D.B[id]||D.local(id)||D.B[id].country)throw Error('须指定自然或奇境岛 '+id);
      range=[];site=null;marks=[];cuts=[];observed=null;layers=[];
      const mesh=D.build(id,{season:size||'summer',snow:size==='winter'}),room=D.workroom(id),at=D.landmark(id);
      if(cuts.length){
        const move=index=>{
          let a=0,b=cuts.length;
          while(a<b){const i=(a+b)>>1;if(cuts[i]<index)a=i+1;else b=i;}
          return index-9*a;
        };
        range=range.map(([a,b,f])=>[move(a),move(b),f]);
        marks=marks.map(([k,a,b,m])=>[k,move(a),move(b),m]);
        layers=layers.map(([k,a,b])=>[k,move(a),move(b)]);
      }
      const aprons=checkLampFeet(id,mesh,site,marks,D,M);
      const [x,y]=room.a,[signed,half,z,roof]=room.b,w=Math.abs(signed),wl=D.B[id].wl;
      if(!site||site.landmark.u!==at.u||site.landmark.v!==at.v||x!==at.u||y!==at.v)
        throw Error(id+' 工坊、灯位与地表定位不一致');
      const volumes=[],n=signed<0?16:1;
      for(let j=0;j<n;j++){
        const a=2*j/n-1,b=2*(j+1)/n-1;
        const span=n===1?w:w*Math.sqrt(1-((a+b)*.5)**2);
        volumes.push([x-span,x+span,y+a*half,y+b*half,z+.371,roof-.601]);
      }
      volumes.push([x-.88,x+.88,y+half-.23,y+half+1.359,z+.492,z+6.81]);
      let near=0,shore=Infinity,edge=Infinity,wet=0,rock=0,crown=0,leaves=0,example;
      // 落脚线按 0.26 格取样，体柱从能迈过的小石块上方量到头顶。
      const footprints=new Map(),city=(u,v)=>u*137+v;
      let route=0,den=0,lamp=0,arch=0,local=0,highest=-Infinity;
      function reserve(k,u,v,r,low,high){
        const floor=site.floor(u,v),box=[u-r,u+r,v-r,v+r,floor+low,floor+high];
        for(let x=Math.floor(u-r);x<=Math.floor(u+r);x++)for(let y=Math.floor(v-r);y<=Math.floor(v+r);y++){
          const cell=city(x,y);
          if(!footprints.has(cell))footprints.set(cell,[]);
          footprints.get(cell).push({k,u,v,box,low});
        }
      }
      const path=[...site.way,[x,y+1.8]];
      for(let j=1;j<path.length;j++){
        const [a,b]=path[j-1],[c,d]=path[j],l=Math.ceil(Math.hypot(c-a,d-b)/.26);
        for(let i=0;i<l;i++)reserve('route',a+(c-a)*i/l,b+(d-b)*i/l,.312,.631,7.42);
      }
      for(const [u,v] of site.dens||[])reserve('den',u,v,1.047,.426,4.12);
      if(passages[id]){
        const [u,v,a]=passages[id];
        for(let i=0;i<=45;i++){
          const t=4.8-i*(4.8+4.1)/45;
          reserve('arch',u-t*Math.sin(a),v+t*Math.cos(a),.329,.731,7.724);
        }
      }
      for(const [u,v] of site.lamps)reserve('lamp',u,v,.387,.342,6.615);
      const p=mesh.p;
      for(const [first,last,planted] of range){
        for(let i=first;i<last;i+=9){
          const mat=mesh.m[i/3]%32,pk=mesh.m[i/3]>>5;
          const tree=pk>=D.PK.tree&&pk<D.PK.lamp;
          if(planted&&!tree)continue;
          const leaf=tree&&(mat===M.leaf||mat===M.pleaf);
          if(!leaf&&!solids.includes(mat))continue;
          if(leaf)leaves++;
          const X=[p[i],p[i+3],p[i+6]],Y=[p[i+1],p[i+4],p[i+7]],Z=[p[i+2],p[i+5],p[i+8]];
          const x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),z0=Math.min(...Z),z1=Math.max(...Z);
          let tri;
          // 叶子可从动物和脚下掠过，但不准进入室内、门口和工作台。
          if(!leaf)outer:for(let a=Math.floor(x0);a<=Math.floor(x1);a++)for(let b=Math.floor(y0);b<=Math.floor(y1);b++){
            const cell=footprints.get(city(a,b));
            if(!cell)continue;
            for(const {k,u,v,box,low} of cell){
              if(x0>=box[1]||x1<=box[0]||y0>=box[3]||y1<=box[2]||z0>=box[5]||z1<=box[4])continue;
              if(k==='lamp'&&aprons.some(a=>a.u===u&&a.v===v&&i>=a.start&&i<a.end&&a.mat===mat))continue;
              tri ||= X.map((v,j)=>[v,Y[j],Z[j]]);
              if(!intersects(tri,box))continue;
              // 兽穴保护区比单个地格还宽，地面的小雪纹或铺路石可能在斜坡的高端。
              // 只对这两种做整片实高复核，沿用上面的原高度。树木、岩块和灯柱全按原判定。
              if((k==='route'||k==='den')&&!pk&&(mat===M.snow||mat===M.rock)&&
                 layers.some(([kind,from,to])=>from<=i&&i<to&&(kind==='stone'||(kind==='snow'&&mat===M.snow)))){
                let height=-Infinity;
                terrainPoints(p,i,(x,y,z)=>{height=Math.max(height,z-site.floor(x,y));});
                if(Number.isFinite(height)&&height<low){
                  highest=Math.max(highest,height);local++;continue;
                }
              }
              if(k==='route')route++;else if(k==='den')den++;else if(k==='arch')arch++;else lamp++;
              if(!example)example={mat,k,u,v,tri:tri.map(pt=>pt.map(v=>Math.round(v*100)/100))};
              break outer;
            }
          }
          if(x0>=x+w||x1<=x-w||y0>=y+half+1.385||y1<=y-half||z0>=roof||z1<=z+.37)continue;
          tri ||= X.map((v,k)=>[v,Y[k],Z[k]]);
          near++;
          if(volumes.some(box=>intersects(tri,box))){
            if(leaf)crown++;else rock++;
            if(!example)example={mat,pk,tri:tri.map(pt=>pt.map(v=>Math.round(v*100)/100))};
          }
        }
      }
      for(const [left,right,back,front] of volumes){
        for(let i=0;i<=16;i++)for(let j=0;j<=12;j++){
          const u=left+(right-left)*i/16,v=back+(front-back)*j/12;
          const limit=D.coastRadius(Math.atan2(v-24,u-24),id)-Math.hypot(u-24,v-24);
          edge=Math.min(edge,limit);
          if(wl!=null&&(!D.B[id].wet||D.B[id].wet(u,v))){
            const clearance=site.floor(u,v)-wl;
            shore=Math.min(shore,clearance);
            if(clearance<.091)wet++;
          }
        }
      }
      if(local)console.log(id+' 路面和雪纹实高复核',local,'次，最高高出地面',+highest.toFixed(4));
      const row={id,x,y,near,leaves,crown,rock,route,arch,den,lamp,edge:+edge.toFixed(3),freeboard:shore===Infinity?null:+shore.toFixed(3),wet};
      rows.push(row);
      if(crown||rock||route||arch||den||lamp||wet||edge<.387)faults.push({row,example});
    }
  }finally{PP.WILDLANDS=W;if(springs)PP.SPRINGS=springs;}
  console.table(rows);
  if(faults.length){
    console.log(JSON.stringify(faults));
    throw Error('工坊、步道、灯柱、动物站位或岸线存在冲突');
  }
  console.log('工坊净空与岸线通过，'+rows.length+' 个地点。');
}
// 在出生眼高和动物站位之间测 9×3 条视线，横向覆盖身体中心及两侧。
// 仅作几何遮挡筛查。动物会转头和走动，身体轮廓与实际屏幕边缘仍需实拍判断。
function visibility(mesh,D,id,subject,lean=0){
  const p=mesh.p,field=!!subject.field,start=field?{u:subject.x,v:subject.y}:D.spawn(id);
  const eye=Math.ceil(D.surfZ(id,start.u,start.v)*4)/4+7.2-lean*2.342;
  const u=start.u+(subject.u-start.u)*lean*.284,v=start.v+(subject.v-start.v)*lean*.284;
  const dx=subject.u-u,dy=subject.v-v,dist=Math.hypot(dx,dy),ex=dx/dist,ey=dy/dist;
  const h=subject.height||3.2,z=D.surfZ(id,subject.u,subject.v),width=field?.638:h*.296;
  const spots=[];
  for(const level of (field?[.61,.872,1]:[.369,.647,.917]))for(let i=-4;i<=4;i++){
    const across=i*width/4;
    spots.push({x:dx-ey*across,y:dy+ex*across,z:z+h*level-eye,stop:1});
  }
  const left=Math.min(u,subject.u-width)-.027,right=Math.max(u,subject.u+width)+.027;
  const top=Math.min(v,subject.v-width)-.027,bottom=Math.max(v,subject.v+width)+.027;
  const minZ=Math.min(eye,z+h*.344),maxZ=Math.max(eye,z+h);
  // 手艺台本身应可见，仅检查背景植株或建筑挡住台面的情况。
  for(let i=0;i<p.length;i+=9){
    if(Math.max(p[i],p[i+3],p[i+6])<left||Math.min(p[i],p[i+3],p[i+6])>right||
      Math.max(p[i+1],p[i+4],p[i+7])<top||Math.min(p[i+1],p[i+4],p[i+7])>bottom||
      Math.max(p[i+2],p[i+5],p[i+8])<minZ||Math.min(p[i+2],p[i+5],p[i+8])>maxZ)continue;
    if(field&&Math.floor(mesh.m[i/3]/32)===subject.pk)continue;
    const tx=u-p[i],ty=v-p[i+1],tz=eye-p[i+2];
    const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2];
    const bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2];
    const qx=ty*az-tz*ay,qy=tz*ax-tx*az,qz=tx*ay-ty*ax,depth=bx*qx+by*qy+bz*qz;
    for(const s of spots){
      const px=s.y*bz-s.z*by,py=s.z*bx-s.x*bz,pz=s.x*by-s.y*bx;
      const det=ax*px+ay*py+az*pz;
      if(Math.abs(det)<1e-9)continue;
      const U=(tx*px+ty*py+tz*pz)/det;
      if(U<0||U>1)continue;
      const V=(s.x*qx+s.y*qy+s.z*qz)/det;
      if(V<0||U+V>1)continue;
      const t=depth/det;
      if(t<.013||t>=s.stop)continue;
      s.stop=t;
      s.hit={pk:Math.floor(mesh.m[i/3]/32),mat:mesh.m[i/3]%32};
    }
  }
  const by={},hits=spots.filter(s=>s.hit);
  for(const s of hits){
    const key=s.hit.pk+'/'+s.hit.mat;
    by[key]=(by[key]||0)+1;
  }
  return {id,species:subject.species,hits:hits.length,high:spots.slice(18).filter(s=>s.hit).length,
    center:spots.filter((s,i)=>i%9===4&&s.hit).length,by:JSON.stringify(by)};
}
function checkVisibility(env){
  const D=env.window.PP.DEST;
  const list=which==='all'?D.LIST.filter(id=>!D.local(id)&&!D.B[id].country):which.split(',');
  const rows=[],craft=[],{FIELDWORK,FIELD_ART}=env.window.PP;
  for(const id of list){
    const mesh=D.build(id,{season:size||'summer',snow:size==='winter'});
    for(const q of FIELDWORK.sites(id))for(const lean of [0,1]){
      const height=FIELD_ART.height(q);
      if(!Number.isFinite(height)||height<=0)throw Error(id+' 的野外操作视点无效');
      craft.push(visibility(mesh,D,id,{...q,height,species:q.kind+(lean?' 探身':' 到站')},lean));
    }
    for(const subject of D.wildPositions(id))rows.push(visibility(mesh,D,id,subject));
  }
  console.table(rows);
  console.log('野外操作站位和探身共 '+craft.length+' 组，局部遮挡 '+craft.filter(r=>r.hits).length+' 组');
  if(craft.some(r=>r.hits))console.table(craft.filter(r=>r.hits));
  const blocked=craft.filter(r=>r.center||r.hits>3);
  if(blocked.length)throw Error('野外操作台被遮挡 '+JSON.stringify(blocked));
  const touched=rows.filter(r=>r.hits);
  console.log(rows.length+' 个站位，'+touched.length+' 个站位需结合实拍核对局部遮挡');
  const hidden=rows.filter(r=>r.hits>=18||r.center===3);
  if(hidden.length)throw Error('出生视线遮住了动物的大部分身体或整条中心线 '+JSON.stringify(hidden));
}
// 和建模线程一样不提供 DOM，直接验材质、网格、树根表复制及季节特例。
function checkModels(){
  const vm=require('node:vm'),assert=require('node:assert/strict');
  const env=vm.createContext({window:{},console,performance});
  require('./load-landscapes.cjs')(env);
  if(outArg==='--shoals')return checkDives(env);
  if(outArg==='--sites')return checkSites(env);
  if(outArg==='--views')return checkVisibility(env);
  const {DEST:D,g3}=env.window.PP;
  const list=which==='all'?D.LIST.filter(id=>!D.local(id)):which.split(',');
  const rows=[],missedTwigs=[];let inspectedTwigs=0;
  for(const id of list){
    if(!D.B[id])throw Error('岛名不存在 '+id);
    const names=D.lampNames(id);
    const climates=[];
    assert.equal(new Set(names).size,D.lamps(id).length,id+' 灯名唯一');
    for(const season of ['spring','summer','autumn','winter']){
      const tag=id+' '+season;
      const m=D.build(id,{season,snow:season==='winter'});
      const pickCounts=new Map(),triangles=m.p.length/9,room=D.workroom(id);
      let snow=0,glow=0,tiny=0;
      assert(Number.isInteger(triangles)&&triangles>0&&triangles<250000,tag+' 三角面预算');
      for(const key of ['p','n','c','m','w']){
        assert.equal(m[key].length,triangles*(['m','w'].includes(key)?3:9),tag+' 顶点长度 '+key);
        assert(m[key].every(Number.isFinite),tag+' 非有限值 '+key);
      }
      const p=m.p;
      for(let i=0;i<p.length;i+=9){
        const v=i/3,pk=Math.floor(m.m[v]/32),material=m.m[v]%32;
        assert(Number.isInteger(material)&&material>=0,tag+' 材质');
        pickCounts.set(pk,(pickCounts.get(pk)||0)+1);
        if(material===g3.MAT.snow)snow++;
        if(pk===D.PK.lmk||pk===D.PK.tea||pk===D.PK.station){
          const x=p[i+3]-p[i],y=p[i+4]-p[i+1],z=p[i+5]-p[i+2];
          const u=p[i+6]-p[i],v=p[i+7]-p[i+1],w=p[i+8]-p[i+2];
          if(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)<1e-6)tiny++;
          if(material===g3.MAT.glow&&pk===D.PK.lmk){
            for(let k=i;k<i+9;k+=3){
              const [a,b,h]=room.bulb;
              if(Math.hypot(p[k]-a,p[k+1]-b,(p[k+2]-h)*.408)<.614)glow++;
            }
          }
        }
      }
      const roots=D.trees(id),saved=JSON.stringify(roots);
      D.restoreTrees(id,JSON.parse(saved));assert.equal(JSON.stringify(D.trees(id)),saved,tag+' 树根表恢复');
      if(env.window.PP.FIELDWORK?.book[id])for(let j=0;j<roots.length;j++){
        const q=D.woodSpot(id,j),root=roots[j],wl=D.B[id].wl;
        inspectedTwigs++;
        if(!q||!q.points.length||q.points.some(([x,y,z])=>!Number.isFinite(x+y+z)||
          !D.inside(x,y,.08,id)||wl!=null&&z<wl+.06||Math.hypot(x-root[0],y-root[1])>2.1)){
          missedTwigs.push({id,season,index:j,root,center:q?.center});
        }
      }
      for(const pk of [D.PK.gate,D.PK.lmk,...D.lamps(id).map((_,k)=>D.PK.lamp+k),...roots.map((_,k)=>D.PK.tree+k)]){
        assert((pickCounts.get(pk)||0)>1,tag+' 交互编号 '+pk);
      }
      if(id==='coffee')assert.equal(snow,0,tag+' 咖啡园常绿');
      if(id==='snow')assert((pickCounts.get(D.PK.tea)||0)>1,tag+' 茶壶');
      if(id==='antarctic')assert((pickCounts.get(D.PK.station)||0)>1,tag+' 记录仪');
      assert.equal(tiny,0,tag+' 工坊针尖面');
      assert(glow>0,tag+' 灯泡光源和模型不匹配');
      assert.equal(m.sway,0,tag+' 摆动状态');
      assert.equal(m.pick,0,tag+' 交互状态');
      // 热带季节切换不得让雪线或秋叶误入。温带判定以实际网格、颜色和雪材质为准。
      let trait=0;
      for(let k=0;k<m.p.length;k+=313){
        trait=(Math.imul(trait,16777619)^Math.round(m.p[k]*8192)^Math.round(m.c[k]*32768))>>>0;
      }
      climates.push({season,snow,signature:triangles+'-'+trait});
      rows.push({id,season,triangles,workshop:pickCounts.get(D.PK.lmk),trees:roots.length,snow});
    }
    const [spring,summer,autumn,winter]=climates;
    if(['coffee','jungle','sea','beach','savanna','desert'].includes(id)){
      assert(climates.every(row=>row.snow===0),id+' 热带场景不得积雪');
      assert.equal(new Set(climates.map(r=>r.signature)).size,1,id+' 热带场景不得误用温带落叶');
    }
    if(['forest','lake','academy'].includes(id)){
      assert(winter.snow>summer.snow,id+' 冬季积雪');
      assert.notEqual(summer.signature,autumn.signature,id+' 秋叶与夏季树冠相同');
      assert.notEqual(spring.signature,winter.signature,id+' 冬季与春季网格相同');
    }
  }
  console.table(rows);
  if(missedTwigs.length)throw Error('树根旁没有可以拾取的干枝或已经泡在水里 '+JSON.stringify(missedTwigs));
  console.log('已逐一校验 '+inspectedTwigs+' 处干枝的位置、落脚水位和拾取号。');
  console.log('四季建模通过，'+list.length+' 个地点，'+rows.length+' 套网格。最大三角面数 '+Math.max(...rows.map(r=>r.triangles)));
}
if(require.main!==module)module.exports={diveIndex};
else if(['--seasons','--shoals','--sites','--views'].includes(outArg))checkModels();
else if(!opts.nativeGPU)throw Error('实机检查需 DESKTOPIA_GPU=1，仅限独立的硬件显卡 Edge。');
else runPlaytest(test,opts).catch(e=>{console.error(e);process.exitCode=1;});
