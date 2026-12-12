// 澄湾市实景巡检。默认连续从传送门走到六家柜台、潮音贝雕、船舱和三个钓点，再沿岸返回。
// node scripts/test-metro-art.cjs [证据目录] [walk,city,front,crew,shore,lights,people,trees,swim] [视口宽] [day|dusk|night] [summer|winter]
// 仅用隔离档。walk 由真实地图自动寻路并对准，固定摄影机则用于跨版本的像素对照。
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs');
const [directory='',arg,size,phase='day',season='summer']=process.argv.slice(2);
const modes=(arg||'walk,city,front,shore').split(',');
const width=Number(size)||880, height=Math.round(width*.62)+40;
const out=directory&&path.resolve(directory);
if(out)fs.mkdirSync(out,{recursive:true});
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.exposeFunction('metroEvidence',async (key,jpeg)=>{
      if(!out||!/^[a-z0-9-]+$/i.test(key))throw Error('证据文件名无效');
      const bytes=Buffer.from(jpeg,'base64');
      if(bytes.length<7000)throw Error(key+' 画面为空');
      fs.writeFileSync(path.join(out,key+'.jpg'),bytes);
    });
    await page.addInitScript(({phase,season})=>{
      window.requestAnimationFrame=()=>0;
      const RealDate=Date, began=RealDate.now();
      const hour=phase==='night'?23:phase==='dusk'?18:10,month=season==='winter'?0:season==='autumn'?9:season==='spring'?2:6;
      const zero=new RealDate(2026,month,13,hour,26).getTime();
      window.Date=class extends RealDate{
        constructor(...args){super(...(args.length?args:[zero+RealDate.now()-began]));}
        static now(){return zero+RealDate.now()-began;}
      };
      let seed=260712;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    },{phase,season});
  }};
async function run(page){
  const result=await page.evaluate(async ({modes,phase,season,save})=>{
    if(!PP.g3.init())throw Error('WebGL2 初始化失败');
    const I=PP.isle,D=I.fpDebug,M=PP.METRO3D,env=PP.env.get();
    PP.env.get=()=>({...env,time:{...env.time,phase},fx:season==='winter'?{snow:1}:{}});
    PP.season=()=>season;
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    PP.setView('isle');I.sync();I.fpStart();
    if(PP.HORIZON)await PP.HORIZON.prepare('metro').ready;
    I.travel('metro'); const f=I.fpState();D.rebuild();
    f.keys.clear();f.auto=null;f.mx=f.my=null;
    for(let j=0;j<18;j++)D.tick(1/30);
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d');
    const driver=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    const shots=[],legs=[],lights=[],people=[],trees=[],swim=[],failures=[],panels=[];
    function place(panel,key){
      const w=375,h=Math.round(w*panel.height/panel.width),i=panels.length%9;
      if(i===0){
        const sheet=document.createElement('canvas');sheet.width=w*3;sheet.height=(h+22)*3;
        const g=sheet.getContext('2d');g.fillStyle='#152735';g.fillRect(0,0,sheet.width,sheet.height);
        window.sheet=sheet;
      }
      const g=window.sheet.getContext('2d'),x=i%3*w,y=Math.floor(i/3)*(h+22);
      g.drawImage(panel,x,y,w,h);g.fillStyle='#e8ebe8';g.font='15px sans-serif';g.fillText(key,x+7,y+h+16);
      panels.push(key);
      if(i===8)return window.metroEvidence('panel-'+Math.floor((panels.length-1)/9),window.sheet.toDataURL('image/jpeg',.94).split(',')[1]);
    }
    const snap=async (key,yaw=f.yaw,pitch=f.pitch,readPick=false)=>{
      if(!save&&!readPick)return null;
      Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),fade:0,yaw,pitch});
      f.aim=null;f.waitPick=null;PP.g3.cancelHover();
      const pass=()=>{
        ctx.clearRect(0,0,canvas.width,canvas.height);
        I.renderBack(ctx);I.renderFront(ctx);
        if(f._herr)throw Error(f._herr);
        if(gl.isContextLost()||gl.getError())throw Error('WebGL 渲染失败');
      };
      const t=performance.now();
      pass();
      if(f.waitPick||readPick){
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        await new Promise(r=>setTimeout(r,1));
      }
      pass();
      const aim=D.hot(),pk=aim?.pk??null;
      shots.push({key,pk,k:aim?.k||'',at:{...f.q},yaw,pitch,renderMs:Math.round(performance.now()-t)});
      if(save){
        const r=I.rect(),frame=document.createElement('canvas');
        frame.width=r.vw;frame.height=r.vh;
        frame.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
        await window.metroEvidence(key,frame.toDataURL('image/jpeg',.944).split(',')[1]);
        await place(frame,key);
      }
      return pk;
    };
    if(modes.includes('city'))await snap('spawn');
    if(modes.includes('walk')){
      D.nav();
      const targets=[M.sites[0],M.sites[1],M.sites[3],M.sites[2],M.sites[5],M.extras[1],M.sites[4],
        M.spots[1],M.extras[0],M.spots[0],M.spots[2],{id:'home',u:24,v:44.5,yaw:Math.PI/2}];
      for(const s of targets){
        let n=0,hits=0,swim=0,air=0;const touches=[];
        const [x,y]=s.stand||[s.u,s.v],start={...f.q};
        D.walkAddress(s);
        for(;n<2000&&(f.mapGoal||f.auto);n++){
          D.tick(1/30);
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69)){
            hits++;
            const {u,v,z}=f.q;
            touches.push({n,at:{...f.q},why:D.why(u,v,z),clear:[.1,.15,.25,.5].map(h=>!D.bodyHits(u,v,z+h,7.65)),air:f.air,swim:f.swim});
          }
          if(f.swim)swim++;
          if(f.air)air++;
        }
        const d=Math.hypot(x-f.q.u,y-f.q.v),end={...f.q};
        const good=d<.79&&!f.mapGoal&&!f.auto&&!f.swim&&!hits&&(!s.room||M.room(f.q.u,f.q.v)===s.room);
        let pk=await snap('walk-'+s.id,f.yaw,f.pitch,!!s.pk);
        if(s.pk&&s.pk!==pk&&good){
          for(let j=0;j<2&&pk!==s.pk;j++)pk=await snap('repeat'+j+'-'+s.id,f.yaw,f.pitch,true);
        }
        const row={id:s.id,start,end,d,n,hits,swim,air,touches,good,pk,expected:s.pk,ok:good&&(!s.pk||s.pk===pk)};
        if(!row.ok)failures.push(s.id);
        legs.push(row);
        console.log('PLAYTEST '+s.id+' '+n+' d='+d.toFixed(2)+' hits='+hits+' pk='+pk+' expected='+(s.pk||'-'));
      }
    }
    if(modes.includes('lights')){
      const map=document.createElement('canvas');
      map.width=PP.G.W;map.height=PP.G.H;
      const g=map.getContext('2d');
      D.nav();
      for(const [i,[u,v]] of M.lamps.entries()){
        const pk=PP.DEST.PK.lamp+i;
        D.mapToggle();D.mapRender(g,map.width,map.height);
        const state=D.mapState(),link=state.links.find(l=>l.p.u===u&&l.p.v===v);
        if(link)D.mapClick(link.x+26,link.y+11);
        else D.mapClick(state.r.X(u),state.r.Y(v));
        let hits=0,n=0;
        for(;n<1200&&(f.mapGoal||f.auto);n++){
          D.tick(1/30);
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69))hits++;
        }
        const d=Math.hypot(u-f.q.u,v-f.q.v),yaw=Math.atan2(v-f.q.v,u-f.q.u);
        const pitch=Math.atan2((M.floor(u,v)+3.711-f.q.z-7.21)*.408,d);
        const target=D.hotFromId(pk),mask=()=>PP.econ.E().trailLights?.metro||0;
        const number=mask();
        let gpu=false,hot;
        for(let j=0;j<3&&!gpu;j++){
          await snap('lamp-'+i+'-'+j,yaw,pitch,true);
          hot=D.hot();gpu=!!(hot?.k==='trail'&&hot.lamp&&hot.i===i&&hot.id==='metro');
        }
        if(gpu)I.click(hot);
        const toggled=mask()===(number^(1<<i));
        if(toggled){
          if(i===0)await snap('lamp0-off',yaw,pitch,true);
          I.click(D.hotFromId(pk));
        }
        const ok=!D.mapState()&&!hits&&!f.swim&&!f.auto&&!f.mapGoal&&target?.lamp&&gpu&&toggled&&mask()===number;
        lights.push({i,n,hits,at:{...f.q},d,gpu,toggled,ok});
        if(!ok)failures.push('lamp-'+i);
      }
    }
    const fixed=async (key,u,v,yaw,pitch,z=null)=>{
      const bottom=D.surf(u,v,M.walkZ(u,v)+.71),ground=z??bottom.z;
      if(!Number.isFinite(ground))throw Error(key+' 无落脚点');
      Object.assign(f.q,{u,v,z:ground,lv:1});
      const wet=z!=null&&z<0;
      Object.assign(f,{swim:wet,under:wet,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false});
      const clipped=D.bodyHits(u,v,ground+.1,wet?1.2:7.69);
      await snap(key,yaw,pitch);
      if(clipped){
        if(save)shots.at(-1).clipped=true;
        failures.push('camera-'+key);
      }
    };
    if(modes.includes('city')){
      await fixed('entry',23.41,39.06,-1.536,.04);
      await fixed('street',21.81,28.52,-1.44,.15);
      await fixed('square',23.65,24.39,-1.472,.295);
      await fixed('shell',26.82,17.46,-.413,-.168);
      await fixed('clock',24.59,20.67,-Math.PI/2,.719);
      await fixed('quay',34.39,15.83,-.238,-.149);
      await fixed('alley',7.13,27.29,-1.61,.103);
      await fixed('orchard',12.31,37.88,1.018,.097);
      await fixed('return',23.6,19.91,1.606,.1);
      await fixed('seaside',36.09,30.07,-1.21,-.091);
      await fixed('gardens',21.64,17.06,-2.62,.08);
    }
    if(modes.includes('front'))for(const s of M.sites){
      const p=s.pt(0,s.d+5.87);
      if(s.id==='garden')await fixed('front-'+s.id,17.626,16.002,Math.atan2(-1.603,-2.676),.41);
      else await fixed('front-'+s.id,p[0],p[1],s.yaw,.151);
      await fixed('door-'+s.id,...s.door,s.yaw,-.073);
    }
    if(modes.includes('crew'))for(const s of M.sites){
      const p=s.pt(-.65,1.12),q=s.pt(0,2.56);
      await fixed('crew-'+s.id,q[0],q[1],s.yaw,-.18);
      await fixed('stock-'+s.id,p[0],p[1],s.yaw-.934,-.263);
    }
    if(modes.includes('people')){
      // 逐小时在实体体素上复核，避免稀疏的测绘点遗漏灯柱、墙角或固定缆桩。
      const seen=new Set();
      for(let hour=0;hour<=23;hour++){
        for(let i=0;i<1620;i++){
          const list=M.people(i*.15,hour,null);
          for(const p of list){
            const hits=D.bodyHits(p.u,p.v,p.z+.19,7.24);
            let sample=people.find(q=>q.pk===p.pk);
            if(!sample){sample={pk:p.pk,nm:p.nm,seconds:0,hits:0};people.push(sample);}
            sample.seconds+=.15;
            if(hits){sample.hits++;sample.first||={u:p.u,v:p.v,z:p.z,hour,i};}
            seen.add(p.pk);
          }
        }
      }
      for(const p of people)if(p.hits)failures.push('crowd-'+p.pk);
      for(const p of M.people(performance.now()/1000)){
        const dest=M.people(performance.now()/1000,undefined,null).find(q=>q.pk===p.pk);
        if(!dest)continue;
        const offsets=[0,.38,-.38,1.19,-1.19,Math.PI,2.07,-2.07];
        for(const offset of offsets){
          const a=dest.yaw+offset,x=dest.u+Math.cos(a)*2.86,y=dest.v+Math.sin(a)*2.86;
          if(M.room(x,y)||M.walkZ(x,y)<1||D.bodyHits(x,y,M.walkZ(x,y)+.15,7.68))continue;
          await fixed('person-'+p.pk,x,y,a-Math.PI,-.237);
          break;
        }
      }
      if(seen.size!==10)failures.push('crowd-missing');
    }
    if(modes.includes('swim')){
      const route=[[34.39,15.83,0],[40.82,13.56,3.83],[44.86,15.44,5.153],[45.4,22,4.778],
        [44.43,29.62,5.094],[43.27,33.84,3.714],[36,33.44,0]];
      const [u,v]=route[0];
      Object.assign(f.q,{u,v,z:D.surf(u,v,M.walkZ(u,v)+.25).z,lv:1});
      Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false});
      f.keys.clear();D.tick(1/60);
      let submerged=0,landed=0;
      for(let j=1;j<route.length;j++){
        const [x,y,depth]=route[j],last=j===route.length-1;
        let n=0,hits=0;
        for(;n<300;n++){
          const dx=x-f.q.u,dy=y-f.q.v,d=Math.hypot(dx,dy),dz=-depth-f.q.z;
          if(d<.118&&(last||f.swim&&Math.abs(dz)<.221))break;
          f.keys.clear();
          if(d>=.118){f.yaw=Math.atan2(dy,dx);f.keys.add('f');}
          if(f.swim)f.keys.add(last||f.vz<Math.min(9,Math.max(-9,dz*8))?'up':'sink');
          D.tick(1/60);
          if(f.swim){
            if(f.under)submerged++;
            if(D.bodyHits(f.q.u,f.q.v,f.q.z))hits++;
          }else if(submerged&&!f.air)landed++;
        }
        f.keys.clear();
        const next=route[last?0:j+1];
        await snap('swim-'+j,Math.atan2(next[1]-y,next[0]-x),last?-.285:-.142);
        swim.push({j,n,hits,submerged,landed,at:{...f.q},swim:f.swim,under:f.under});
        if(n===300||hits||I.dest()!=='metro'||last&&(!submerged||!landed||f.swim||f.air)){
          failures.push('swim-'+j);break;
        }
      }
    }
    if(modes.includes('trees')){
      const e=PP.econ.E();
      e.fort||={egg:''};e.fort.t=Date.now();e.fort.fuel=0;e.branchTimes={};
      for(const [i,[u,v,sp,z]] of PP.DEST.trees('metro').entries()){
        const row={i,sp,at:[u,v],ok:false};
        for(const a of [0,1.72,-1.31,-2.96,-.657,2.28]){
          const d=2.18,x=u+Math.cos(a)*d,y=v+Math.sin(a)*d;
          if(!PP.DEST.inside(x,y,.52,'metro')||M.room(x,y)||M.walkZ(x,y)<1||D.bodyHits(x,y,z+.161,7.75))continue;
          Object.assign(f.q,{u:x,v:y,z,lv:1});
          Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false});
          await snap('tree-'+i,Math.atan2(v-y,u-x),Math.atan2((3.975-7.21)*.408,d),true);
          const hot=D.hot();
          if(hot?.k!=='trail'||hot.i!==i||hot.id!=='metro'||hot.lamp)continue;
          const before=e.fort.fuel;
          I.click(hot);row.ok=!!e.branchTimes['metro.'+i]&&Math.abs(e.fort.fuel-before-4)<.01;
          if(row.ok)break;
        }
        trees.push(row);
        if(!row.ok)failures.push('tree-'+i);
      }
    }
    if(modes.includes('shore')){
      await fixed('ferry',35.57,28.93,-.757,-.16);
      await fixed('deck',41.15,29.14,-Math.PI/2,-.122);
      await fixed('cabin',41.15,24.56,-Math.PI/2,-.073);
      await fixed('dive',44.1,22.8,1.33,-.19,-3.97);
      await fixed('sea',42.1,29.15,.123,-.23);
      await fixed('north-bay',40.83,15.34,-1.056,-.18,-3.91);
      await fixed('under-pier',42.83,33.36,-1.071,-.17,-4.46);
      await fixed('west-bay',45.31,22.66,-3.035,-.11,-3.65);
      await fixed('toward',41.12,29.56,-2.97,.083);
    }
    if(panels.length%9)await window.metroEvidence('panel-'+Math.floor(panels.length/9),window.sheet.toDataURL('image/jpeg',.94).split(',')[1]);
    return {driver,phase,season,legs,shots,lights,people,trees,swim,failures,triangles:D.cpu().p.length/9};
  },{modes,phase,season,save:!!out});
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));
  const {driver,legs,shots,triangles,lights,people,trees,swim,failures}=result;
  if(failures.length)throw Error('澄湾市巡检未通过 '+failures.join('、'));
  return {driver,triangles,legs:legs.length,lights:lights.length,people:people.length,trees:trees.length,swim:swim.length,ticks:[...legs,...lights].reduce((a,b)=>a+b.n,0),shots:shots.length,
    clipped:shots.filter(s=>s.clipped).map(s=>s.key)};
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
