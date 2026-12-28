// 维洛拉门前、背风墙、落水口和脚下。实景取景，逐点找可站立的落脚点，独立于走路、购物用例。
// node scripts/test-town-weathering.cjs 输出目录 summer day --all
// --all 换为 --sample、--bench 或 --only=quay,works。第三个参数为 day、rain 或 night。
// --lenses=polarbear 对照三个旧站位和新树下的自由环看，镜头不能在环看中退回第一人称。
// --callers=cat、--callers=hamster 或 --callers=polarbear 实测停步、侧身、视点和准星。
// --jetty 实际走到渔台，过栈桥见造船匠并折返。逐步记录旅人、靴位中心和眼点，表格可复验最差时刻。
// --approach 进港后走到粮房百叶、落水管、磨塔挑梁下，再回栈桥。
// --porches 分辨石榴院、牧户、灶房、榆木屋和泉宅从高檐到近处窗下的细节。
// --sluice 对照港务灯塔背后的旧卡位，近看落水和上巷，沿斜压顶实际步行回铃匠之家。
// --gables 高视角沿街看十六处屋架，水晶球看花房和公所，再进议事厅分区检查。
// 另可在 --gables 后加 --archive=本地旧版目录，对照相同相机，单独替换其中 metro3d.js 和 coveHouses.js。
// --lily 在真实营业时间和室内正式眼高观察百合花房，另测可见的水位和扦插苗。
// 选填第五个参数为旧 report.json，用其实际身位复拍并核对该处仍能站人。--callers 则重用同一时刻的行人巡路。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
require('node:os').setPriority(16);
const [out,season='summer',phase='day',select='--sample',ref]=process.argv.slice(2);
if(!out)throw Error('请指定实拍输出目录');
const archive=select==='--gables'&&ref?.startsWith('--archive=')?ref.slice(10):'';
const log=ref&&!archive?JSON.parse(fs.readFileSync(ref,'utf8')):null;
const prior=log?.shots;
const startClock=(select.startsWith('--callers=')||select==='--jetty')&&log?log.shots[0].time-log.legs[0].walk/30:null;
if(startClock!==null&&!Number.isFinite(startClock))throw Error('缺少上次的抵达时间');
fs.mkdirSync(out,{recursive:true});
const options={viewport:{width:1116,height:702},nativeGPU:process.env.DESKTOPIA_GPU==='1',async setup(page){
  page.setDefaultTimeout(300000);
  if(archive){
    for(const file of ['metro3d.js','coveHouses.js']){
      const body=fs.readFileSync(path.join(archive,file),'utf8');
      await page.route('**/js/'+file+'*',route=>route.fulfill({body,contentType:'text/javascript'}));
    }
  }
  await page.exposeFunction('storePortView',(key,data)=>{
    if(!/^[-a-zA-Z0-9]+$/.test(key)||data.length<6000)throw Error('无效实拍 '+key);
    fs.writeFileSync(path.join(out,key+'.jpg'),Buffer.from(data,'base64'));
  });
  await page.addInitScript(({season,phase})=>{
    window.requestAnimationFrame=()=>0;
    let seed=60472;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const D=Date,t=+new D(2026,{spring:3,summer:6,autumn:9,winter:0}[season],13,phase==='night'?22:11,17);
    window.Date=class extends D{constructor(...a){super(...(a.length?a:[t]));}static now(){return t;}};
  },{season,phase});
}};
runPlaytest(async page=>{
  const result=await page.evaluate(async({season,phase,select,prior,archive,startClock})=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,g=P.g3,Q=P.QUARTER,M=P.METRO3D,C=P.COVE,K=2.83/1.155;
    if(!g.init())throw Error('需要 WebGL2');
    const env=P.env.get(),fx=season==='winter'?{snow:1,cloud:.58}:phase==='rain'?{rain:.839,wind:.24,cloud:.792,dark:.129}:{};
    P.env.get=()=>({...env,time:{...env.time,phase:phase==='night'?'night':'day'},fx});P.season=()=>season;
    Object.assign(P.G.save.settings,{sound:false,quiet:true,fpFull:true,fpKeysHide:true,fpMouse:false,fpDist:0,worldHigh:false,
      isleBg:true,reduceMotion:true,fpQ:'fine',islePix:false,fpAdaptive:false});
    const jetty=select==='--jetty',lead=jetty?'cat':/^--(?:callers|lenses)=/.test(select)?select.split('=')[1]:null;
    if(lead){
      if(!P.SPECIES[lead])throw Error('未知物种 '+lead);
      const p=P.Pet.create(lead,P.SPECIES[lead].coats[0],'书信');
      Object.assign(p.d,{id:'qa-town-'+lead,wild:false,ownHome:'castle'});
      P.addPet(p);P.menuRun('pet:'+p.d.id+':main');
    }
    P.setView('isle');I.sync();I.fpStart();await P.HORIZON?.prepare('metro')?.ready;
    I.travel('metro');D.rebuild();if(g.fullWorld)await g.fullWorld();
    const f=I.fpState();f.keys.clear();D.nav();for(let i=0;i<16;i++)D.tick(1/30);
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
    const ctx=cv.getContext('2d'),stage=I.rect(),frame=document.createElement('canvas');
    frame.width=stage.vw;frame.height=stage.vh;
    const crop=frame.getContext('2d'),pixel=new Uint8Array(4),shots=[],missing=[],failed=[];
    const device=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    const bench=select==='--bench';
    const render=()=>{
      f.last=performance.now();f._cam=null;f._camT=null;
      const start=performance.now();
      ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
      const cpu=performance.now()-start;
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      if(f._err||f._herr||gl.isContextLost()||gl.getError())throw Error('绘制失败 '+(f._err||f._herr||''));
      return [cpu,performance.now()-start];
    };
    const floor=(u,v)=>D.surf(u,v,C.walkZ(u,v)+.98).z;
    const fit=(u,v,z=floor(u,v))=>z>.08&&Number.isFinite(u+v+z)&&D.navFree(1,u,v)&&!D.bodyHits(u,v,z+.184,7.189);
    async function shot(key,spots,target){
      const old=prior?.find(s=>s.key===key);
      if(old){spots=[old.pos];target=old.target;}
      const at=spots.find(p=>fit(p[0],p[1]));
      if(!at){missing.push(key);if(old)failed.push(key+' 旧落脚点失效');return;}
      const [u,v]=at,z=floor(u,v);
      Object.assign(f.q,{u,v,z,lv:1});f.keys.clear();
      Object.assign(f,{_hero:null,eyeH:null,auto:null,mapGoal:null,swim:false,air:false,under:false,vz:0,crouch:false,
        glide:false,pose:null,_cam:null,_camT:null,camZ:null,lastP:null,bob:0,bankAim:null,highTilt:0,shoulder:null,
        aim:null,boom:0,camD:0,mx:null,my:null,yaw:Math.atan2(target[1]-v,target[0]-u),pitch:0,last:performance.now()});
      g.cancelHover();
      for(let j=0;j<4;j++){
        f._cam=f._camT=null;const [a,b,h]=D.cam().eye;
        f.pitch=Math.atan2(target[2]-h,K*Math.hypot(target[0]-a,target[1]-b));
      }
      const cold=render();await new Promise(r=>setTimeout(r,1));
      const warm=render(),times=[];
      if(bench)for(let i=0;i<24;i++){
        f.yaw+=i<12?.019:-.019;times.push(render());
      }
      const view=D.cam(),eye=view.eye,shift=old?Math.hypot(...eye.map((t,i)=>t-old.eye[i])):0;
      const clips=D.bodyHits(eye[0],eye[1],eye[2]-.067,.144);
      shots.push({key,pos:[u,v,z],eye,shift,target,yaw:f.yaw,pitch:f.pitch,actual:[view.yaw,view.pitch,view.third],clips,cold,warm,times});
      if(clips||shift>.15)failed.push(key);
      crop.drawImage(cv,-stage.vx0,-stage.vy0);
      await window.storePortView(key,frame.toDataURL('image/jpeg',.954).split(',')[1]);
    }
    if(select.startsWith('--lenses=')){
      const angles=[
        ['cistern',-7.232576071,25.03960958,[-1.46,-.614,-.178,.17,.47,.873,2.674]],
        ['quay',42.65951206,8.004511665,[-.273,.01,.092,.184,.358,1.042,2.284]],
        ['ringer',32.136568266,1.888770535,[-.83953,1.577,1.752,1.926,2.101,2.36,2.537]],
        ['civic',17.161876754,7.06215995,[3.498,3.541,3.583,3.628,3.681]],
      ];
      const prefs=P.G.save.settings;
      Object.assign(prefs,{worldHigh:true,fpDist:7});
      for(const [id,u,v,anglesAt] of angles){
        const home=Q.find(id)||M.sites.find(s=>s.id===id);
        prefs.worldZoom=id==='civic'?25:17.7;
        const goal=[u+7*Math.cos(home.yaw),v+7*Math.sin(home.yaw),floor(u,v)+5.613];
        for(const [j,yaw] of anglesAt.entries()){
          I.orbit({yaw,pitch:-.678});
          const key='spin-'+id+'-'+j;
          await shot(key,[[u,v]],goal);
          const frame=shots.at(-1);
          if(frame?.key!==key)continue;
          const eye=f._hero?.eyeWorld;
          const h=frame.eye,angle=Math.atan2(Math.sin(frame.actual[0]-yaw),Math.cos(frame.actual[0]-yaw));
          frame.offset=eye?Math.hypot(h[0]-eye[0],h[1]-eye[1],(h[2]-eye[2])/K):null;
          if(!eye||Math.abs(angle)>.048||frame.actual[2]<1.63||f.p?.d?.species!==lead)failed.push('环看 '+key);
        }
      }
      if(missing.length)failed.push('自由环看失去原站位');
      return {device,phase,season,world:I.dest(),width:cv.width,height:cv.height,hero:f.p?.d?.species,shots,missing,failed};
    }
    if(jetty||select.startsWith('--callers=')){
      const L=P.TOWNLIFE,requests=jetty?['netter','boatwright','netter']:lead==='cat'?['netter','boatwright','spring','miller','potter','glazier','ringer','builder','cook']:
        ['spring','miller','potter','builder'];
      if(f.p?.d?.species!==lead)throw Error('隔离档主角选择未生效');
      // 34.3328 秒是 port-receive-y 中旅人挡住船匠的那次出发时间。
      const raw=performance.now.bind(performance);let moment=null,clock=startClock??(jetty?34.3328:raw()/1000);
      Object.defineProperty(performance,'now',{value:()=>moment??raw(),configurable:true});
      const legs=[],active=f.p,person=id=>L.visible('metro').find(p=>p.id===id);
      function watch(dt=0){
        clock+=dt;moment=clock*1000;f._cam=null;f._camT=null;f.last=moment;
        ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
        if(f._err||f._herr||gl.isContextLost()||gl.getError())throw Error('居民绘制失败');
        // 逐步行走时，寻路、准星和绘制要读取同一时钟。不能让热区查询先跑回真实时间。
        if(!jetty)moment=null;
      }
      const take=async (key,id)=>{
        const b=person(id),p=b?.meet,eye=f._hero?.eyeWorld;
        const gap=p&&eye?Math.hypot(...p.eye.map((v,i)=>v-eye[i])):null;
        const row={key,id,player:[f.q.u,f.q.v,f.q.z],eye,worker:b&&[b.u,b.v,b.z,b.yaw],gap,gaze:p?.gaze,feet:p?.feet,lift:p?.lift,
          busy:!!b?.busy,talk:b?.talk,time:clock,read:D.hot()?.pk,range:D.hot()&&D.fpRange(D.hot())};
        crop.drawImage(cv,-stage.vx0,-stage.vy0);
        await window.storePortView(key,frame.toDataURL('image/jpeg',.954).split(',')[1]);
        shots.push(row);return row;
      };
      watch(0);
      for(const id of requests){
        const local=L.byId[id],start={...f.q},q=L.find(local.pk);
        if(!q||q.walking){missing.push(id);continue;}
        let n=0,bad=0,wet=0;
        const transit=[],key=jetty?String(legs.length)+'-':'';
        let prev=M.traffic().find(a=>a.id==='tourist');
        D.walkAddress(q);
        while(n<3800&&(f.auto||f.mapGoal)){
          n++;D.tick(1/30);
          if(f.swim||f.air)wet++;
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.096,7.68))bad++;
          if(jetty){
            watch(1/30);
            const s=M.traffic().find(a=>a.id==='tourist'),eye=f._hero?.eyeWorld;
            if(!eye||!s||!prev)throw Error('漏了旅行人与相机');
            const gap=Math.hypot(s.u-f.q.u,s.v-f.q.v),eyeGap=Math.hypot(s.u-eye[0],s.v-eye[1]);
            const speed=Math.hypot(s.u-prev.u,s.v-prev.v)*30;
            transit.push({t:clock,n,u:s.u,v:s.v,z:s.z,x:f.q.u,y:f.q.v,h:f.q.z,gap,eyeGap,speed});
            if((Math.abs(s.z-f.q.z)<3.58&&(gap<1||eyeGap<.8))||speed>5.491)failed.push(key+'交会-'+n);
            if(n%5===0&&gap<9.15)await take('cross-'+key+String(n).padStart(3,'0'),id);
            prev=s;
          }
        }
        const [u,v]=M.footPlace(q),delta=Math.hypot(f.q.u-u,f.q.v-v);
        // 途中按实际经过的游戏时间推进。停稳后用同一个镜头观察，不手造朝向和招手状态。
        if(!jetty)watch(n/30);
        const a=await take('arrive-'+key+id,id);
        // 准星读到船匠时仍可能是旅客的脸挡在屏幕中间。取视线线段与每位路人的最近距离。
        let sight=Infinity,passer;
        function inspect(){
          const actor=person(id),eye=f._hero?.eyeWorld;
          if(!actor||!eye)throw Error('缺少眼点 '+id);
          const x=actor.u-eye[0],y=actor.v-eye[1],r=x*x+y*y;
          for(const s of M.traffic()){
            if(s.pk<7410||Math.abs(s.z-actor.z)>3.58)continue;
            const a=s.u-eye[0],b=s.v-eye[1],part=Math.max(0,Math.min(1,(a*x+b*y)/Math.max(.001,r)));
            const gap=Math.hypot(a-part*x,b-part*y);
            if(gap<sight){sight=gap;passer={id:s.id,time:clock,u:s.u,v:s.v};}
          }
        }
        inspect();
        const spins=[];
        for(let i=1;i<=28;i++){
          watch(.112);inspect();
          const p=person(id);
          spins.push([p?.yaw,p?.meet?.gaze,p?.meet?.lift,p?.talk]);
          if(!jetty&&(i===4||i===9||i===16))await take('turn-'+i+'-'+id,id);
        }
        const b=await take('replied-'+key+id,id);
        const same=active===f.p&&Math.hypot(...b.player.map((x,i)=>x-a.player[i]))<.001;
        const ok=sight>1.112&&!bad&&!wet&&delta<.05&&same&&b.read===q.pk&&!b.range&&b.gaze>.85&&b.gap!=null&&b.gap<.153;
        if(!ok)failed.push('来客 '+id);
        legs.push({id,start,goal:[u,v],delta,walk:n,bad,wet,same,ok,spins,sight,passer,transit});
      }
      if(missing.length)failed.push('当班未遇 '+missing.join(','));
      return {device,phase,season,world:I.dest(),width:cv.width,height:cv.height,hero:active.d.species,shots,legs,missing,failed};
    }
    if(select==='--approach'){
      const home=Q.find('sheaf'),mill=M.sites.find(s=>s.id==='bakery');
      const check=async(s,k,key,d,j,x,y,h)=>{
        const {f,l}=Q.kit.aspect(s,k),pts=[];
        for(const t of [0,-.427,.761,-1.061,1.642,-1.826])for(const v of [0,-.561,.794,-1.646,1.37,2.115,-2.585]){
          const p=f(j+v,l+d+t,0);
          if(!Q.within(p[0],p[1],.27)&&!M.room(p[0],p[1]))pts.push(p);
        }
        await shot(key,pts,f(x,l+y,h));
      };
      await check(home,1,'grain-slot',3.91,.082,-.568,.388,16.757);
      await check(home,1,'grain-sill',2.248,1.242,.316,.21,4.317);
      await check(home,1,'grain-spout',2.551,3.607,3.041,.213,6.141);
      await check(home,1,'grain-eave',5.022,3.693,.621,.104,11.682);
      for(const side of [1,2]){
        const x=side===1?-2.104:2.218;
        await check(mill,side,'mill-post-'+side,3.47,x+.33,x,.189,10.641);
        await check(mill,side,'mill-stone-'+side,5.109,x-.575,x,.228,13.765);
        await check(mill,side,'mill-wing-'+side,7.963,x+1.633,x,-1.581,20.964);
      }
      const [u,v,z,yaw]=C.landing,xx=Math.cos(yaw),yy=Math.sin(yaw);
      const goal=(a,b,c)=>[u+xx*a+yy*b,v+yy*a-xx*b,z+c];
      await shot('bridge-end',[[u,v]],goal(2.63,.04,1.023));
      await shot('home-ward',[[u,v]],goal(-5.473,.668,6.498));
      if(missing.length)failed.push('进港街景缺机位 '+missing.join(','));
      return {device,phase,season,world:I.dest(),width:cv.width,height:cv.height,hero:f.p?.d?.species,shots,missing,failed};
    }
    if(select==='--porches'){
      for(const id of ['courtyard','glen','stone','woodside','cistern']){
        const s=Q.find(id),gate=s.d,w=s.w,outer=(w+1.181)*.505;
        const side=id==='glen'?-s.flip:1;
        const points=(aim,d)=>{
          const arr=[];
          for(const y of [d,d-.321,d+.453,d+.812,d-.749,d+1.414,d-.981,d+1.956])for(const k of [0,.743,-.743,1.576,-1.576,2.217,-2.217]){
            const p=s.uv(aim+k,s.d+y);
            if(!Q.within(...p,.27)&&!M.room(...p))arr.push(p);
          }
          return arr;
        };
        for(const [label,from,d,x,y,h] of [
          ['street',0,5.743,0,gate+.134,s.top*.542],
          ['brace',side*1.497,3.53,side*1.814,gate+.72,7.419],
          ['craft',side*outer,2.41,side*outer,gate+.356,3.024],
          ['lintel',-.193,2.981,.096,gate+.364,9.016],
          ['walk',-side*2.241,4.612,-side*1.497,gate+.312,5.913]
        ])await shot(label+'-'+id,points(from,d),s.pt(x,y,h));
      }
      return {device,phase,season,world:I.dest(),width:cv.width,height:cv.height,hero:f.p?.d?.species,shots,missing,failed};
    }
    if(select==='--sluice'){
      const s=M.sites[4],a=Q.kit.aspect(s,2),wall=a.f,l=a.l,w=a.w;
      const side=(x,y)=>{
        const ps=[];
        for(const d of [0,.296,.436,.615,.931,1.274,1.811,2.247,2.87,3.51]){
          for(let i=0;i<(d?12:1);i++){
            const p=wall(x+d*Math.cos(i*Math.PI/6),l+y+d*Math.sin(i*Math.PI/6),0);
            if(!M.room(p[0],p[1])&&!Q.within(p[0],p[1]))ps.push(p.slice(0,2));
          }
        }
        return ps;
      };
      const lower=[32.7827230385,3.3109111781],oldBase=C.floor(...lower);
      if(!D.bodyHits(...lower,oldBase+.123,7.215))failed.push('原背沟仍可挤入');
      for(const [name,x,v,u,y,h] of [
        ['downpipe',-w-2.521,-.191,-w-.31,.779,3.03],['inlet',-w-1.731,-.645,-w-.313,1.979,6.7],
        ['grill',-w-1.475,-.193,-w-.534,.525,.676],['west',-w-2.89,1.734,-w-.074,1.328,5.259],
        ['ridge',.366,4.625,.348,1.693,9.219],['ridge-east',2.637,4.785,-.729,1.937,8.331],
        ['hill',2.613,6.181,.136,.456,14.22],['high',-1.143,4.616,-w+.026,2.179,7.711],
        ['end',-.716,3.127,-1.337,1.217,9.147],['lower',-w-2.536,-1.338,-2.189,.792,8.13],
        ['cliff',w+.753,3.812,-w+.245,2.13,8.782],['outlet',-w-.893,1.842,-w-.476,.631,2.056],
      ])await shot('wall-'+name,side(x,v),wall(u,l+y,h));
      const routes=[],address=Q.find('ringer');
      // 保留实测最早四个卡点，贴回原来的平面坐标。不能随着坡面变化改用别处的取景点。
      const trials=[[37.325606981,4.118266263],[37.97130985,4.9571225],[38.21298552,5.9586902],[35.56399527,3.4351549]];
      function travel(title,goal){
        const from=[f.q.u,f.q.v,f.q.z];
        let ticks=0,blocked=0,fall=0;
        while(ticks<2400&&(f.auto||f.mapGoal)){
          ticks++;D.tick(1/30);
          if(f.air||f.swim)fall++;
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.149,7.312))blocked++;
        }
        const deviation=Math.hypot(f.q.u-goal[0],f.q.v-goal[1]);
        routes.push({title,from,to:[f.q.u,f.q.v,f.q.z],ticks,blocked,fall,deviation});
        if(ticks>=2400||blocked||fall||deviation>.124)failed.push(title);
      }
      for(const [u,v] of trials){
        if(!fit(u,v)){missing.push('上巷 '+u);continue;}
        Object.assign(f.q,{u,v,z:floor(u,v),lv:1});Object.assign(f,{_hero:null,air:false,auto:null,mapGoal:null,vz:0,swim:false,aim:null});
        f.keys.clear();D.walkAddress(address);travel('高巷进屋 '+u,M.footPlace(address));
        f.mapGoal={id:'metro',u,v,lv:1};travel('从屋里回高巷 '+u,[u,v]);
      }
      if(routes.length!==8)failed.push('未走完高巷往返');
      return {device,phase,season,world:I.dest(),width:cv.width,height:cv.height,hero:f.p?.d?.species,shots,missing,failed,routes};
    }
    if(select==='--gables'){
      const settings=P.G.save.settings;
      const modules=['metro3d','coveHouses'].map(k=>String(P.geometryModules[k]).length);
      const arch=String(P.geometryModules.metro3d).includes('function vault(');
      if(archive===arch)throw Error('新旧大厅的构造无法区分');
      const outside=(s,close=1)=>{
        const rows=[];
        for(const delta of [4.8,3.6,2.143,1.414,1.19,6.135,7.3])for(const j of [0,-1,1,-1.854,1.854]){
          const p=s.uv(j,s.d+delta*close);
          if(!Q.within(...p,.367)&&!M.room(...p))rows.push(p);
        }
        return rows;
      };
      const hold=(yaw,pitch)=>{
        I.orbit({yaw,pitch});
        for(let i=0;i<16;i++){f._cam=null;f._camT=null;D.cam();}
      };
      const globe=async (key,yaw)=>{
        // 方窗的 orbit 与球内的转角分别存放。放大球体以检查屋顶，用实际的摄影视角转到同一立面。
        settings.planetBox={size:635,cx:.5,cy:.5};
        settings.crystalAngle={yaw:-Math.PI*.75-yaw,pitch:key.includes('civic')?.693:.403};
        hold(yaw,-.534);I.crystalView(true);
        await new Promise(r=>setTimeout(r,214));
        const at=[f.q.u,f.q.v,f.q.z],old=f.p;
        const cold=render();await new Promise(r=>setTimeout(r,23));const warm=render();
        if(!settings.planetView||I.dest()!=='metro')failed.push(key+' 水晶球状态');
        await window.storePortView(key,cv.toDataURL('image/jpeg',.954).split(',')[1]);
        I.crystalView(false);await new Promise(r=>setTimeout(r,117));
        const same=old===f.p&&at.every((x,i)=>x===[f.q.u,f.q.v,f.q.z][i]);
        if(!same)failed.push(key+' 切换改变角色');
        shots.push({key,pos:at,yaw,cold,warm,same,angle:settings.crystalAngle,box:settings.planetBox});
      };
      for(const s of [...M.sites,...Q.homes]){
        const target=s.pt(s.bias||0,.124,(s.top||14.5)+.261);
        const points=outside(s);
        if(!points.some(p=>fit(...p)))points.unshift(s.outside);
        settings.worldHigh=true;settings.worldZoom=s.id==='civic'?25:17.7;settings.fpDist=7;
        for(const sign of [-1,1]){
          const pan=s.yaw+sign*(s.id==='civic'?.687:.463);
          hold(pan,-.678);
          await shot('ridge-'+s.id+(sign===1?'-e':'-w'),points,target);
        }
        if(s.id==='garden'||s.id==='civic')await globe('ball-'+s.id,s.yaw+.351);
        settings.worldHigh=false;settings.fpDist=0;I.orbit(null);
      }
      // 将眼点放在实测可站立处。以原先的工作中心为参照，复查柜背、吊灯、沙盘和入口。
      const s=M.sites[5];
      const around=(sx,sy)=>{
        const pts=[];
        for(const d of [0,.167,.298,.517,.851,1.081,1.431,1.883]){
          for(let j=0;j<(d?8:1);j++){
            const x=sx+d*Math.cos(Math.PI*j/4),y=sy+d*Math.sin(Math.PI*j/4);
            if(Math.abs(x)<s.w-.451&&Math.abs(y)<s.d-.399)pts.push(s.uv(x,y));
          }
        }
        return pts;
      };
      for(const [name,fromX,fromY,x,y,h] of [
        ['ledger',-.166,1.391,-1.589,-.069,5.147],['spire',-1.711,1.735,0,-s.d+.585,10.632],
        ['record',-1.812,1.831,-2.154,-s.d+.612,7.184],['drawer',1.213,1.234,2.16,-s.d+.686,6.656],
        ['vault',-.252,2.031,-.235,-.564,14.389],['tiles',-.747,3.346,.172,1.375,.274],
        ['relief',.984,2.859,2.923,2.593,4.071],['lower',-.55,2.719,1.621,2.378,2.114],
        ['piles',.959,1.028,4.003,.759,5.415],['office',.313,3.143,.095,-2.396,6.076],
        ['letters',-.862,2.573,-2.932,3.074,3.511],['return',-3.47,-1.576,-.589,s.d,7.065]
      ])await shot('room-'+name,around(fromX,fromY),s.pt(x,y,h));
      const orbit={angles:0,inside:0,nearest:null,maxHeight:0,examples:[]};
      if(arch)for(const h of shots.filter(q=>q.key.startsWith('room-'))){
        const [u,v,z]=h.pos;Object.assign(f.q,{u,v,z});f.auto=f.mapGoal=f._hero=null;
        for(const elevated of [false,true]){
          settings.worldHigh=elevated;settings.fpDist=7;
          for(let j=0;j<12;j++)for(const pitch of [-.336,-.832,-1.313]){
            const yaw=s.yaw+j*Math.PI/6;
            I.orbit({yaw,pitch});f.camD=7;f.boom=+elevated;
            for(let r=0;r<3;r++){f._cam=f._camT=null;D.cam();}
            const [a,b,c]=D.cam().eye,[x,y]=s.local(a,b),height=c-s.z;
            orbit.angles++;
            if(Math.abs(x)>s.w-.079||Math.abs(y)>s.d)continue;
            orbit.inside++;
            orbit.maxHeight=Math.max(orbit.maxHeight,height);
            // 用整跨肋架与墙边托木的保守下缘，低于实板。与几何测试的逐面测量配合。
            const t=x/(s.w-.079),inset=s.w-.079-Math.abs(x);
            const crown=15.237+.792-3.163*t*t-.186*t*t*t*t-.469;
            const brace=inset<.653&&[0,s.d/2,s.d-.207].some(k=>Math.abs(Math.abs(y)-k)<=.233);
            const bottom=brace?Math.min(crown,10.993+inset*2.266/.653):crown;
            const gap=bottom-height;
            if(!orbit.nearest||orbit.nearest.gap>gap)orbit.nearest={gap,key:h.key,x,y,height,bottom};
            if(gap<.066&&orbit.examples.length<12)orbit.examples.push({key:h.key,yaw,pitch,elevated,x,y,height,bottom});
          }
        }
      }
      if(arch&&(!orbit.inside||orbit.examples.length))failed.push('大厅镜头触及顶板');
      return {device,phase,season,world:I.dest(),width:cv.width,height:cv.height,hero:f.p?.d?.species,shots,missing,failed,modules,arch,orbit};
    }
    if(select==='--lily'){
      const s=M.sites[2],store=P.G.save.econ?.metro?.port;
      const coords=(x,y)=>{
        const list=[];
        for(const r of [0,.191,.371,.551,.778,1.092,1.723,2.369])for(let j=0;j<(r?8:1);j++){
          const k=j*Math.PI/4,point=s.uv(x+r*Math.cos(k),y+r*Math.sin(k));
          if((M.room(...point)===s.room)===(Math.abs(x)<s.w&&Math.abs(y)<s.d))list.push(point);
        }
        return list;
      };
      for(const [name,x,y,x1,y1,h] of [
        ['entry',.31,15.935,0,0,10.934],['maritime',10.508,10.153,0,.329,11.612],
        ['cliff',-10.638,10.003,0,.687,10.915],['door',.463,6.824,.1,0,8.919],
        ['rose',.781,9.949,0,s.d,16.219],['soffit',1.74,-.802,0,1,15.936],
        ['middle',-.726,2.39,-1,-1.67,5.814],['stem',-2.492,.593,-3.694,.16,5.126],
        ['westbuds',-1.576,1.391,-2.794,2.496,5.377],['trumpet',-2.335,-.159,-3.757,-.55,5.773],
        ['vines',-2.442,.917,-4.108,.296,6.887],['fern',2.853,-.799,4.044,-.554,2.741],
        ['water',2.856,-1.862,3.337,-3.074,4.021],['seed',2.571,1.428,3.067,2.784,2.13],
        ['counter',-.167,1.419,-1.047,-.628,5.096]
      ])await shot('lily-'+name,coords(x,y),s.pt(x1,y1,h));
      // 仅在下面四张对照图注入隔离档中四个苗床和蓄水池的极值。
      if(store?.spring&&store.nursery){
        store.spring.roof=60;store.nursery.beds=[-1,0,45,95];
        await shot('lily-full',coords(2.856,-1.862),s.pt(3.337,-3.074,4.021));
        await shot('lily-beds',coords(2.571,1.428),s.pt(3.067,2.784,2.13));
        store.nursery.beds=[0,14,91,100];
        await shot('lily-mature',coords(2.571,1.428),s.pt(3.067,2.784,2.13));
        await shot('lily-faucet',coords(2.41,-1.923),s.pt(3.931,-3.251,5.029));
      }
      return {device,phase,season,world:f.dest,width:cv.width,height:cv.height,hero:f.p?.d?.species,shots,missing,failed};
    }
    const only=select.startsWith('--only=')?select.slice(7).split(','):bench?['quay','garden','works','stone']:
      select==='--all'?null:['courtyard','glen','quay','cistern','works','bakery','pier','market'];
    for(const s of [...M.sites,...Q.homes]){
      if(only&&!only.includes(s.id))continue;
      const view=(kind,i,dx,away,aim,h)=>{
        const w=i%2?s.d:s.w,l=i%2?s.w:s.d,face=Q.kit.step(s.pt,0,0,0,i*Math.PI/2);
        const points=[];
        for(const t of [1,1.17,.831,.729,1.48])for(const dl of [0,-.68,.82,-1.479,1.51,-2.47,2.33]){
          const [u,v]=face(w*dx+dl,l+away*t,0);
          if(!Q.within(u,v,.27)&&!M.room(u,v))points.push([u,v]);
        }
        return shot(kind+'-'+s.id,points,face(w*aim,l+.134,h));
      };
      const side=s.dx*.535>s.dy*.845?1:3;
      if(!bench)await view('street',0,0,5.743,0,(s.top||13.16)*.542);
      await view('steps',0,0,2.168,0,.674);
      if(!bench)await view('corner',0,.203*(s.flip||1),2.24,.726*(s.flip||1),2.378);
      await view('wall',side,side===1?.539:-.539,2.272,side===1?.396:-.396,3.236);
      if(!bench)await view('rear',2,-.154,3.314,-.023,4.267);
      if(!bench)await view('side',4-side,-.127,2.823,.071,4.172);
    }
    return {device,phase,season,world:f.dest,width:cv.width,height:cv.height,hero:f.p?.d?.species,shots,missing,failed};
  },{season,phase,select,prior,archive:!!archive,startClock});
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));
  console.log(result.device,result.hero,result.shots.length,'无安全脚点',result.missing,'失败',result.failed);
  if(!result.shots.length||result.failed.length)throw Error('维洛拉取景回归失败');
  return result.shots.length;
},options).catch(e=>{console.error(e);process.exitCode=1;});
