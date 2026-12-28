// 维洛拉住家。默认做几何检查，给出 --play 时在隔离档中走进每家，拍正面、侧面和手边。
// node scripts/test-vellora-dwellings.cjs <目录> [--play summer day fine 1180]
// 画面档位支持 pixel、auto 和 fine。auto 保留自适应，不强行固定某个像素密度。
// 追加 --survey 输出四角、两侧墙脚与窗顶、地面和屋梁。用 --only=potter,quay 可单独复查指定门牌。
// --rain 追加阴雨，保留 --survey 和 --only。
// --lead=turtle 根据物种在隔离档选择一位真实主角。默认沿用存档。
// --stride 在巷口与室内步行中连拍两帧与一个侧角，保留正式行进位置。
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const args=process.argv.slice(2),survey=args.includes('--survey'),rain=args.includes('--rain'),stride=args.includes('--stride');
const only=args.find(t=>t.startsWith('--only='))?.slice(7).split(',').filter(Boolean);
const lead=args.find(t=>t.startsWith('--lead='))?.slice(7);
const [out,mode,season='summer',phase='day',quality='fine',size='1180']=args.filter(t=>t!=='--stride'&&t!=='--rain'&&t!=='--survey'&&!t.startsWith('--only=')&&!t.startsWith('--lead='));
if(out)fs.mkdirSync(out,{recursive:true});
const write=(file,data)=>{if(out)fs.writeFileSync(path.join(out,file),JSON.stringify(data,null,2));};
if(mode==='--play'){
  const w=Number(size),h=Math.round(w*.573)+65;
  const opts={viewport:{width:w,height:h},async setup(page){
    page.setDefaultTimeout(180000);
    await page.exposeFunction('homeShot',(key,jpeg)=>{
      assert(/^[a-z0-9-]+$/.test(key));
      const bytes=Buffer.from(jpeg,'base64');
      assert(bytes.length>4200,key+' 空画面');
      fs.writeFileSync(path.join(out,key+'.jpg'),bytes);
    });
    await page.addInitScript(({season,phase})=>{
      window.requestAnimationFrame=()=>0;
      let seed=213160;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const D=Date,zero=D.now(),hour=phase==='night'?23:phase==='dusk'?18:10;
      const t=+new D(2026,{spring:2,summer:6,autumn:9,winter:0}[season],13,hour,24);
      window.Date=class extends D{
        constructor(...a){super(...(a.length?a:[t+D.now()-zero]));}
        static now(){return t+D.now()-zero;}
      };
    },{season,phase});
  }};
  require('./playtest-browser.cjs').runPlaytest(run,opts).catch(error=>{console.error(error);process.exitCode=1;});
}else geometry();

async function run(page){
  const report=await page.evaluate(async ({quality,phase,season,survey,rain,only,stride,lead})=>{
    const P=PP,I=P.isle,g=P.g3,D=I.fpDebug,Q=P.QUARTER,env=P.env.get();
    if(!g.init())throw Error('WebGL 2 不可用');
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const device=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    const weather=season==='winter'?{snow:1,cloud:.64}:rain?{rain:.839,cloud:.792,dark:.128,wind:.296}:season==='spring'?{cloud:.35}:{};
    P.env.get=()=>({...env,time:{...env.time,phase},fx:weather});P.season=()=>season;
    const prefs=P.G.save.settings;
    Object.assign(prefs,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,
      fpQ:quality==='pixel'?'pixel':'fine',fpAdaptive:quality==='auto',islePix:false});
    // 只在隔离档加一个指定物种，走正式主角选择、角色同步与出行入口，不替换摄像机或场景中身体。
    if(lead){
      if(!PP.SPECIES[lead])throw Error('找不到主角物种 '+lead);
      const p=PP.Pet.create(lead,PP.SPECIES[lead].coats[0],'海潮');
      Object.assign(p.d,{id:'qa-harbour-'+lead,wild:false,ownHome:'castle'});
      PP.addPet(p);PP.menuRun('pet:'+p.d.id+':main');
    }
    P.setView('isle');I.sync();I.fpStart();
    await P.HORIZON?.prepare('metro')?.ready;
    I.travel('metro');
    const f=I.fpState();
    const active=f.p,hero=active?.d?.species;
    if(lead&&hero!==lead)throw Error('主角未生效 '+hero);
    D.rebuild();
    if(quality!=='pixel'&&g.fullWorld)await g.fullWorld();
    f.keys.clear();Object.assign(f,{auto:null,mx:null,my:null});
    for(let j=0;j<18;j++)D.tick(1/30);
    const cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
    const ctx=cv.getContext('2d'),shots=[],walks=[],failures=[],camera=[],sleeping=[],books=[];
    const leg=async (s,key)=>{
      D.walkAddress(s);
      const row={key,frames:0,hits:0,air:0};
      const n=key.startsWith('room-')?7+(s.pk%6):13+(key.length%9);
      while((f.auto||f.mapGoal)&&row.frames<4500){
        D.tick(1/30);
        const {u,v,z,lv}=f.q;
        if(f.air)row.air++;
        if(lv!==1||f.swim||f.fade||D.bodyHits(u,v,z+.096,7.68))row.hits++;
        row.frames++;
        if(stride&&f.auto){
          const k='stride-'+key+'-'+String(row.frames).padStart(3,'0');
          if(row.frames===n||row.frames===n+1||key.startsWith('porch-')&&row.frames%31===5)await snap(k);
          if(row.frames===n+2){
            const {yaw,pitch}=f;
            f.yaw+=s.flip??(key.length%2?1:-1);f.pitch-=.119;
            await snap(k+'-side');
            Object.assign(f,{yaw,pitch,_cam:null,_camT:null});
          }
        }
      }
      walks.push(row);
      const [x,y]=P.METRO3D.footPlace(s,f);
      if(!Number.isFinite(x+y))throw Error(key+' 无有效脚点');
      row.d=Math.hypot(x-f.q.u,y-f.q.v);
      if(row.d>.713||row.hits||f.auto||f.mapGoal||f.air||(s.home&&Q.within(f.q.u,f.q.v)!==s))failures.push(row);
    };
    const render=()=>{
      ctx.clearRect(0,0,cv.width,cv.height);
      const start=performance.now();
      I.renderBack(ctx);I.renderFront(ctx);
      const cpu=performance.now()-start;
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      if(f._herr||gl.isContextLost()||gl.getError())throw Error('帧渲染失败 '+(f._herr||''));
      return [cpu,performance.now()-start];
    };
    function cycle(label,prefs){
      const key={key:'v',code:'KeyV',cancelable:true,bubbles:true};
      const event=new KeyboardEvent('keydown',key);
      document.body.dispatchEvent(event);
      document.body.dispatchEvent(new KeyboardEvent('keyup',key));
      const actual=prefs.worldHigh?'high':prefs.fpDist<.5?'return':'third';
      if(!event.defaultPrevented||actual!==label||!f.bankAim?.desk)throw Error('按 V 切换后对焦失效 '+JSON.stringify({label,actual,pose:!!f.bankAim?.desk}));
    }
    const snap=async (key,pt=null,pk=null,back=0)=>{
      const [x,y,z]=pt||[];
      if(typeof back==='string')cycle(back,prefs);
      else prefs.fpDist=back;
      // 此页关了逐帧绘制。重放换镜头的缓动，免得上一间屋留下的第三人称距离影响下一次拾取。
      for(let j=0;j<32;j++){f._cam=null;f._camT=null;D.cam();}
      if(pt){
        const u=x-f.q.u,v=y-f.q.v;
        f.yaw=Math.atan2(v,u);
        for(let j=0;j<3;j++){
          Object.assign(f,{camZ:null,eyeH:null,_cam:null,_camT:null});
          const cam=D.cam(),[a,b,h]=cam.eye;
          if(back){
            const height=h+Math.sin(cam.pitch)*(cam.third||0)*2.83/1.155;
            f.pitch=Math.atan2((z-height)*1.155,2.83*Math.hypot(u,v));
          }else f.pitch=Math.atan2((z-h)*1.155,2.83*Math.hypot(x-a,y-b));
        }
      }
      Object.assign(f,{aim:null,aimT:-Infinity,_cam:null,_camT:null,last:performance.now(),eyeH:null,camZ:null,waitPick:null});
      g.cancelHover();
      const cold=render();
      await new Promise(r=>setTimeout(r,1));
      const warm=render(),aim=D.hot(),read=aim?.pk,cam=D.cam();
      if(pk&&read!==pk)failures.push({key,want:pk,got:read});
      if(pk&&!back&&Math.hypot(...cam.eye.map((v,i)=>v-f._hero.eyeWorld[i]))>.0001)failures.push({key,eye:cam.eye,want:f._hero.eyeWorld});
      const row={key,hero:f.p?.d?.species,sameActor:f.p===active,eyeHeight:cam.eye[2]-f.q.z,cold,warm,pos:{...f.q},cam,read,buff:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
      shots.push(row);
      if(key.startsWith('stride-')){
        const [x,y,z]=cam.eye;
        if(cam.eye.some(a=>!Number.isFinite(a))||D.bodyHits(x,y,z-.092,.184))failures.push({key,eye:cam.eye});
      }
      const stage=I.rect(),frame=document.createElement('canvas');
      frame.width=stage.vw;frame.height=stage.vh;
      frame.getContext('2d').drawImage(cv,-stage.vx0,-stage.vy0);
      await window.homeShot(key,frame.toDataURL('image/jpeg',.948).split(',')[1]);
    };
    const order=['sheaf','glen','cistern','woodside','courtyard','potter','glazier','ringer','quay','stone'];
    if(only&&(!only.length||only.some(id=>!order.includes(id))))throw Error('检查门牌 --only='+only.join(','));
    for(const id of order){
      if(only&&!only.includes(id))continue;
      const s=Q.find(id);
      const r=[1.757,1.414,1.22].find(t=>D.navFree(1,...s.uv(0,s.d+t)));
      const [u,v]=s.uv(0,s.d+(r||1.13));
      if(survey){
        // 先沿街找得到门洞的一段直路。河岸转角不硬退入水面，也不穿到邻居卧室里。
        let pos=null;
        outer:for(const away of [6.116,5.617,4.525,3.537,2.609])for(const offset of [0,1.755,-1.755,2.736,-2.736]){
          let clear=true;
          for(let j=0;j<=16;j++){
            const t=j/16,xy=s.uv(offset*t,s.d+1.229+t*(away-1.229));
            if(!D.navFree(1,...xy)||Q.within(...xy,.498)){clear=false;break;}
          }
          if(clear){pos=s.uv(offset,s.d+away);break outer;}
        }
        if(pos){
          await leg({u:pos[0],v:pos[1],yaw:s.yaw,pitch:.121},'street-'+id);
          await snap('street-'+id,s.pt(.037,s.d,s.top*.746));
          await snap('eaves-'+id,s.pt(s.bias*.5,s.d,s.top+s.rise*.42));
          await snap('skyline-'+id,s.pt(s.bias*.316,s.d-.544,s.top+.693),null,5.17);
          prefs.fpDist=0;f._cam=null;f._camT=null;
        }else failures.push({id,aim:'沿街无一段能看到完整入口的直路'});
      }
      await leg({u,v,yaw:s.yaw,pitch:-.029},'porch-'+id);
      await snap('door-'+id,s.interior(0,-1.1,6.36));
      if(survey){
        await snap('canopy-'+id,s.pt(0,s.d+.191,10.926));
        if(s.entryLamp){
          const [x,y,z]=s.entryLamp;
          await snap('fixture-'+id,s.pt(x,s.d+y,z));
        }
      }
      await leg(s,'room-'+id);
      const pose={...f.q};
      await snap('work-'+id,null,s.pk);
      if(!f.bankAim?.desk)failures.push({id,aim:'没有建立住家对焦'});
      // 曾经在离人物 2 格的切镜过程瞄到桌底。用过渡距离和完整肩镜分别复核实体拾取。
      await snap('between-'+id,null,s.pk,2.045);
      prefs.fpDist=0;prefs.followDist=5.25;
      await snap('high-'+id,null,s.pk,'high');
      await snap('third-'+id,null,s.pk,'third');
      await snap('return-'+id,null,s.pk,'return');
      const switched=shots.slice(-5);
      for(const shot of switched){
        const {eye}=shot.cam;
        const delta=Math.hypot(shot.pos.u-pose.u,shot.pos.v-pose.v,shot.pos.z-pose.z);
        const clear=!D.bodyHits(eye[0],eye[1],eye[2]-.093,.186);
        const depth=s.local(...eye)[1]-s.d,back=shot.key.startsWith('third-')||shot.key.startsWith('high-');
        shot.delta=delta;shot.clear=clear;shot.depth=depth;
        if(!clear||!shot.sameActor||delta>.0001||back&&(!(shot.cam.third>1.75)||depth>=.733)){
          failures.push({key:shot.key,eye,delta,clear,sameActor:shot.sameActor,depth,third:shot.cam.third});
        }
      }
      D.use();
      await new Promise(r=>setTimeout(r,46));
      f._cam=null;D.cam();
      const opened=document.querySelector('.vl-leaf'),close=opened?.querySelector('[data-vl=close]');
      books.push({id,title:opened?.querySelector('header')?.textContent,holding:!!f.bankAim?.desk});
      if(!close||f.bankAim?.desk)failures.push({id,panel:!!close,held:!!f.bankAim?.desk});
      close?.click();
      await new Promise(r=>setTimeout(r,16));
      D.faceAddress(s);
      f.yaw+=.122;f._cam=null;D.cam();
      if(f.bankAim?.desk)failures.push({id,aim:'转头没有释放'});
      await snap('wall-'+id,s.interior(-.22,-s.d+.46,6.241));
      // 两个在正对工作台时容易遗漏的角度。高挂的横杆要真接梁，窗边要能留出过人的间隙。
      if(s.work)await snap('side-'+id,s.interior(s.w-.351,1.581,6.031));
      await snap('exit-'+id,s.interior(-.247,s.d,6.916));
      if(survey){
        // 以进门朝向为准，固定使用世界左右。五间镜像房间的本地左右刚好相反。
        const sight=(name,x,y,z)=>snap('survey-'+id+'-'+name,s.pt(x,y,z));
        for(const a of [-1,1]){
          const side=a<0?'left':'right',x=a*(s.w-.226);
          await sight(side+'-bed',x,.555,2.351);
          await sight(side+'-window',x,.493,8.973);
          await sight(side+'-front',x,s.d-.312,6.824);
          await sight(side+'-back',x,-s.d+.36,7.447);
        }
        await sight('floor',.051,.102,.154);
        await sight('rafters',-.079,-.357,s.top-.601);
        if(['cistern','glazier','potter','stone'].includes(id))
          await sight('skylight',s.bias+(id==='glazier'?1.24:0),0,s.top+s.rise-.261);
        await sight('lintel',-.12,s.d-.089,s.work?12.251:9.611);
        await snap('survey-'+id+'-stove',s.interior(s.w-1.142,-s.d+1.05,4.379));
        await snap('survey-'+id+'-cabinet',s.sideboard((s.dresser[0]+s.dresser[1])/2,.42,4.765));
        await snap('survey-'+id+'-lamp',s.room.bulb);
      }
      // 从站位绕看一周。记录实际回缩后的第三人称眼点和门内外落点，不改连续碰撞。
      for(const distance of [0,5.25])for(let i=0;i<18;i++){
        prefs.fpDist=distance;f._cam=null;f._camT=null;
        f.yaw=s.yaw+i*Math.PI/9;f.pitch=-.227;
        const c=D.cam(),[x,y,z]=c.eye,body=D.bodyHits(x,y,z-.09,.18);
        const probe={id,distance,i,eye:c.eye,d:c.third,body:!!body};
        if(c.eye.some(a=>!Number.isFinite(a))||body)failures.push(probe);
        camera.push(probe);
      }
      await snap('near-'+id,s.desk.f(0,0,3.179),null,4.7);
      prefs.fpDist=0;f._cam=null;f._camT=null;
      if(phase==='night'){
        const rest=P.WINDOWSILLS.resting(s,23*3600,new Set());
        if(rest.length!==s.household.length)failures.push({id,rest:rest.length});
        for(const {p,bed} of rest){
          const {u,v,height}=bed.pose;
          await snap('bed-'+p.id,bed.f(u,v,bed.z+height+.321));
          sleeping.push(p.id);
        }
      }
      D.faceAddress(s);
      if(!f.bankAim?.desk)failures.push({id,aim:'重新对焦失败'});
      f.keys.add('b');for(let j=0;j<5;j++)D.tick(1/30);f.keys.clear();
      f._cam=null;D.cam();
      if(f.bankAim?.desk)failures.push({id,aim:'后退没有释放'});
    }
    await leg({u:24,v:43.5,yaw:Math.PI/2,pitch:0},'gate');
    return {device,hero,quality,phase,season,weather,walks,shots,failures,camera,sleeping,books};
  },{quality,phase,season,survey,rain,only,stride,lead});
  write('report.json',report);
  const {walks,shots,failures,camera,sleeping,device,books}=report;
  const costs=shots.map(p=>p.warm[1]).sort((a,b)=>a-b),med=costs[Math.floor(costs.length/2)];
  const groups={};for(const q of failures){const id=q.key||q.id;groups[id]=(groups[id]||0)+1;}
  console.log({groups,med,failures:failures.slice(0,3)});
  assert(!failures.length);
  return {device,season,phase,quality,walks:walks.length,books:books.length,shots:shots.length,camera:camera.length,sleeping:sleeping.length,med};
}


// 从场景实际输出按顶点检查。绘制侧的器物分批缓存，留好床位和炉门净空的最差一帧。
function geometry(){
  const vm=require('node:vm'),zlib=require('node:zlib'),context=vm.createContext({window:{},console,performance});
  const P=require('./load-landscapes.cjs')(context);
  const read=f=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+f+'.js'),'utf8');
  vm.runInContext(read('coveRooms'),context);
  const Q=P.QUARTER,W=P.WINDOWSILLS,G=P.g3,round=x=>+x.toFixed(5);
  const report={gzip:zlib.gzipSync(read('coveHouses')+read('coveRooms')).length,shapes:{},homes:[],problems:[]};
  const issues=report.problems,names=new Set();
  function verify(name,m,elapsed){
    const n=m.p.length/9;
    assert(Number.isInteger(n)&&n>0,name);
    for(const k of ['p','n','c','m','w'])assert(m[k].every(Number.isFinite),name+' '+k);
    let short=0,bad=0;
    for(let j=0;j<m.n.length;j+=3)if(Math.abs(Math.hypot(...m.n.slice(j,j+3))-1)>.01)short++;
    for(let j=0;j<m.p.length;j+=9){
      const [x,y,z,a,b,c,d,e,f]=m.p.slice(j,j+9);
      const area=Math.hypot((b-y)*(f-z)-(c-z)*(e-y),(c-z)*(d-x)-(a-x)*(f-z),(a-x)*(e-y)-(b-y)*(d-x));
      if(area<1e-10)bad++;
    }
    if(short||bad)issues.push({name,short,bad});
    return report.shapes[name]={n,elapsed:round(elapsed)};
  }
  function sample(name,build){
    const start=performance.now(),m=new G.Mesh();
    build(m);verify(name,m,performance.now()-start);
    return m;
  }
  // 直接把房间、枕芯、睡姿和动态棉被分别投回每张床的坐标。所有床均量实际枕面。
  function pillowCheck(s,bed,body,interior,screen,samples){
    const o=bed.f(0,0,bed.z),basis=(a,b)=>bed.f(a,b,bed.z).map((v,j)=>v-o[j]);
    const X=basis(1,0),Y=basis(0,1),local=(p,i=0)=>{
      const x=p[i]-o[0],y=p[i+1]-o[1];return [x*X[0]+y*X[1],x*Y[0]+y*Y[1],p[i+2]-o[2]];
    };
    const plane=[];
    for(let j=0;j<interior.p.length;j+=9){
      if(interior.m[j/3]%32!==G.MAT.cloth)continue;
      const pts=[0,3,6].map(i=>local(interior.p,j+i));
      if(!pts.every(([u,v,h])=>u>.759&&u<1.54&&v>-.621&&v<.392&&h>.297&&h<.955))continue;
      const [a,b,c]=pts,x=b[0]-a[0],y=b[1]-a[1],X=c[0]-a[0],Y=c[1]-a[1],d=x*Y-y*X;
      if(Math.abs(d)<1e-10)continue;
      plane.push({a,x,y,X,Y,d,m:b[2]-a[2],n:c[2]-a[2]});
    }
    const {u,v,k,height,yaw,kind,a}=bed.pose;
    let gap=Infinity,checks=0;
    const inspect=([U,V,h])=>{
      if(U<.772||h>1.172)return;
      for(const p of plane){
        const x=U-p.a[0],y=V-p.a[1],r=(x*p.Y-y*p.X)/p.d,t=(y*p.x-x*p.y)/p.d;
        if(r<-.00001||t<-.00001||r+t>1.00001)continue;
        gap=Math.min(gap,h-p.a[2]-p.m*r-p.n*t);checks++;
      }
    };
    for(let j=0;j<body.length;j+=9){
      const A=local(body,j),B=local(body,j+3),C=local(body,j+6);
      inspect(A);inspect(B);inspect(C);
      for(const [q,p] of [[A,B],[B,C],[C,A]])if(q[2]<1.18||p[2]<1.18)inspect(q.map((v,i)=>(v+p[i])*.5));
    }
    // 以真实头部椭球检查六帧床被的领口。上翻的领边不能切进脸颊。
    let chin=Infinity;
    const cs=Math.cos(yaw),sn=Math.sin(yaw);
    for(const m of samples)for(let j=0;j<m.p.length;j+=3){
      if(m.m[j/3]%32!==G.MAT.cloth)continue;
      const [U,V,H]=local(m.p,j),x=U-u,y=V-v,z=H-height;
      if(Math.abs(x)>1.58||Math.abs(y)>.75||Math.abs(z)>2.415)continue;
      const d=Math.hypot((cs*x+sn*y)/.367,(cs*y-sn*x)/.361,z/.923)/k;
      chin=Math.min(chin,d);
    }
    // 面向床头的视线逐面求交。门口和门内用相同的脸部目标，记录遮蔽差异。
    const aim=bed.f(u,v,bed.z+height+.321);
    function blocked(from){
      const D=aim.map((v,j)=>v-from[j]);
      for(const m of [screen,interior]){
        const p=m.p;
        for(let j=0;j<p.length;j+=9){
          const dx=p[j+3]-p[j],dy=p[j+4]-p[j+1],dz=p[j+5]-p[j+2];
          const ex=p[j+6]-p[j],ey=p[j+7]-p[j+1],ez=p[j+8]-p[j+2];
          const px=D[1]*ez-D[2]*ey,py=D[2]*ex-D[0]*ez,pz=D[0]*ey-D[1]*ex;
          const det=dx*px+dy*py+dz*pz;if(Math.abs(det)<1e-10)continue;
          const tx=from[0]-p[j],ty=from[1]-p[j+1],tz=from[2]-p[j+2];
          const a=(tx*px+ty*py+tz*pz)/det;if(a<0||a>1)continue;
          const qx=ty*dz-tz*dy,qy=tz*dx-tx*dz,qz=tx*dy-ty*dx;
          const b=(D[0]*qx+D[1]*qy+D[2]*qz)/det;if(b<0||a+b>1)continue;
          const t=(ex*qx+ey*qy+ez*qz)/det;if(t>0&&t<.995)return true;
        }
      }
      return false;
    }
    // 这是固定的高眼位遮蔽回归。实走和近景照片单独使用当前主角的眼点。
    const street=blocked(s.pt(0,s.d+1.24,7.2)),inside=blocked(s.pt(0,1.355,7.2));
    const result={kind,tilt:round(a),pillowFaces:plane.length,checks,gap:round(gap),chin:round(chin),street,inside};
    if(!street||inside||plane.length<300||!checks||gap<0||gap>.042||!Number.isFinite(chin)||chin<1.001)issues.push({id:s.id,bed:bed.index,...result});
    return result;
  }
  let prepared=0;
  const faces=new Map(),rooms=new Map();
  G.detail=(mesh,key,make)=>{
    if(!report.shapes[key]){
      const shape=sample(key,make);
      if(key.startsWith('resting-'))faces.set(key.slice(8),shape.p);
      if(key.startsWith('interior-')||key.startsWith('bed-screens-'))rooms.set(key,shape);
    }
    prepared+=report.shapes[key].n;
  };
  function fixture(s){
    const [u,v]=s.outside,player={u,v,z:s.z},prior=G.detail,key='facade-'+s.id+'-summer';
    let trim=null;
    G.detail=(m,id,build)=>{if(id===key)trim=sample(key,build);};
    const lightAt=(phase,heat)=>{
      const m=new G.Mesh();
      P.TOWNLIFE={heated:()=>heat};
      P.SEAWALL.close(m,{player,season:'summer',phase,t:2.142});
      return m;
    };
    let warm,day,dark;
    try{warm=lightAt('night',true);day=lightAt('day',true);dark=lightAt('night',false);}
    finally{G.detail=prior;}
    assert(trim,key+' 靠近门廊时缺少建筑近景');
    if(!s.entryLamp)return;
    const [x,y,z,n]=s.entryLamp;
    const points=(m,mat)=>{
      const q=[];
      for(let i=0;i<m.m.length;i++){
        if(m.m[i]%32!==mat)continue;
        const [a,b,h]=m.p.slice(i*3,i*3+3);
        const [u,v]=s.local(a,b),r=Math.hypot(x-u,s.d+y-v);
        if(r<.249&&Math.abs(h-z-s.z)<.776)q.push([r,h-z-s.z]);
      }
      return q;
    };
    const glass=points(trim,G.MAT.plaster),arm=points(trim,G.MAT.metal);
    const glow=points(warm,G.MAT.glow),off=points(day,G.MAT.glow).length+points(dark,G.MAT.glow).length;
    const joined=arm.some(([r,h])=>r<.163&&h>.714);
    // 夜间亮面稍露出灯纸，保留顶盖与底座。白天及熄灯时不应有重复亮面。
    const lit=glow.filter(([r,h])=>r>.149&&Math.abs(h)<.375).length;
    const row={id:s.id,joined,glass:glass.length,lit,off};
    if(!joined||glass.length<n*6||lit<n*6||off||glow.some(([r,h])=>r>.165||h<-.342||h>.374))issues.push(row);
    return row;
  }
  const shell=sample('shell',m=>Q.build(m));
  const byCode=new Set(shell.m.map(c=>Math.floor(c/32)));
  const bulbs=[];
  for(let i=0;i<shell.m.length;i++)if(shell.m[i]===G.MAT.glow)bulbs.push(shell.p.slice(3*i,3*i+3));
  for(const s of Q.homes){
    const {id,pk,w,d,desk,household}=s;
    assert(byCode.has(pk),id+' 没有可拾取的工作台');
    assert.equal(s.beds.length,household.length);
    const [lx,ly,lz]=s.room.bulb;
    assert(bulbs.some(([x,y,z])=>Math.hypot(lx-x,ly-y)<.18&&Math.abs(lz-z)<.42),id+' 灯罩和房间光源不一致');
    const duty=new Set(household.map(p=>p.id));
    assert.equal(W.resting(s,23*3600,duty).length,0,id+' 出勤时不应占床');
    assert.equal(W.resting(s,10*3600,new Set()).length,0,id+' 白天不应重复绘制居民');
    const {length:count}=W.resting(s,23*3600,new Set());
    assert.equal(count,s.beds.length,id+' 晚间未回齐');
    const local=p=>{
      const [x,y]=s.local(p[0],p[1]);return [x*s.flip,y,p[2]-s.z];
    };
    let gap=Infinity,head=Infinity,clear=Infinity,sparks=0,cold=0;
    const tops=[],padding=[];
    for(const bed of s.beds){
      const eye=local(bed.f(1.061,-.134,bed.z+1.436));
      const y=local(bed.f(-1.719,0,0))[1],h=eye[2];
      if(bed.side>0){
        gap=Math.min(gap,y+d-1.432);
        head=Math.min(head,eye[1]+d-1.432);
      }
      if(Math.abs(eye[0])>w-.456||Math.abs(eye[1])>d-.438)issues.push({id,eye});
      tops.push([bed.side,bed.i,...eye.map(round),round(h+1.117)]);
    }
    if(gap<.559||head<3.11)issues.push({id,gap,head});
    const opts={player:{u:s.cx,v:s.cy},t:3.3};
    prepared=0;
    P.TOWNLIFE={heated:()=>true};
    sample('visit-'+id,m=>W.show(m,opts));
    const cached=prepared;
    prepared=0;
    const quiltFrames=[sample('night-'+id,m=>W.sleepers(m,opts,23*3600,[],[]))];
    const late=[...s.room.light,s.room.indirect];
    const night=cached+prepared+report.shapes['visit-'+id].n+report.shapes['night-'+id].n;
    prepared=0;
    const sheets=new G.Mesh();W.sleepers(sheets,opts,10*3600,[],[]);
    const day=cached+prepared+report.shapes['visit-'+id].n+sheets.m.length/3;
    const dayLight=[...s.room.light,s.room.indirect];
    if(late[0]+late[1]>=dayLight[0]+dayLight[1]||late[2]>=dayLight[2])issues.push({id,late,dayLight});
    for(const t of [.284,1.446,2.527,4.614,5.743]){
      const m=new G.Mesh();W.sleepers(m,{...opts,t},23*3600,[],[]);quiltFrames.push(m);
    }
    for(const [i,p] of household.entries()){
      assert(!names.has(p.id)&&report.shapes['resting-'+p.id],p.id);
      names.add(p.id);
      // 全部发丝、五官、睡衣顶点都在内墙内，并与上铺板底或床幔横梁留缝。
      const body=faces.get(p.id),bed=s.beds[i];
      // 横置的后床也要量到真实两端。将全部睡姿顶点投回床的长轴，继续用原有的净空界限。
      const origin=local(bed.f(0,0,0)),tip=local(bed.f(1,0,0)),du=tip[0]-origin[0],dv=tip[1]-origin[1];
      assert(Math.abs(Math.hypot(du,dv)-1)<1e-7,id+' 床的长轴长度');
      const roof=bed.i===0&&s.bunks(bed.side)>1?bed.z+4.153-.54:s.work?8.211:s.top-.782;
      let wall=Infinity,above=Infinity,end=Infinity;
      for(let j=0;j<body.length;j+=3){
        const [x,y,z]=local(body.slice(j,j+3));
        wall=Math.min(wall,w-Math.abs(x),d-Math.abs(y));
        above=Math.min(above,roof-z);
        end=Math.min(end,1.553-Math.abs(du*(x-origin[0])+dv*(y-origin[1])));
      }
      padding.push({who:p.id,wall:round(wall),above:round(above),end:round(end),
        contact:pillowCheck(s,bed,body,rooms.get('interior-'+id),rooms.get('bed-screens-'+id),quiltFrames)});
      if(Math.min(wall,above,end)<=0)issues.push(padding.at(-1));
    }
    // 火床在室内轴向，再以实际火焰的活动范围检查石沿和铁栅。
    for(let frame=0;frame<=39;frame++){
      const m=new G.Mesh();opts.t=frame*.33;
      P.TOWNLIFE={heated:()=>frame!==39};
      W.show(m,opts);
      for(let j=0;j<m.m.length;j++){
        if(m.m[j]!==G.MAT.glow)continue;
        const [x,y,z]=local(m.p.slice(j*3,j*3+3));
        const dx=x-(w-1.142);
        if(Math.abs(dx)>.94||y>1.851-d||z>3.8)continue;
        if(frame===39)cold++;else sparks++;
        const front=1.298-.084*(dx/.476)**2;
        clear=Math.min(clear,.476-Math.abs(dx),front-y-d);
      }
    }
    const row={id,count,fixture:fixture(s),staticTarget:local(desk.target).map(round),cached,
      gap:Number.isFinite(gap)?round(gap):null,head:Number.isFinite(head)?round(head):null,
      tops,padding,day,night,dayLight,late,sparks,cold,clear:round(clear)};
    // 在屋心测量时，彩窗作坊与铃匠之家会同时加载两户寝具。
    // 因此用这两间同时进半径时原先的实测峰值，再单独约束单户近景。
    if(clear<=0||cold||sparks<100||cached>15000||day>17306||night>21418)issues.push(row);
    report.homes.push(row);
  }
  assert.equal(names.size,27);
  const total=Object.entries(report.shapes).filter(([name])=>/^(interior|book)-/.test(name)).reduce((n,[,v])=>n+v.n,0);
  if(total>108580||report.shapes.shell.n>20396)issues.push({total,shell:report.shapes.shell.n});
  write('geometry.json',report);
  console.log({count:names.size,shell:report.shapes.shell.n,total,gzip:report.gzip,problems:issues.length});
  if(issues.length)console.log(issues.slice(0,4));
  assert.equal(issues.length,0);
}
