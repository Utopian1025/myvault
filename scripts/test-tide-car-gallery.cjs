// node scripts/test-tide-car-gallery.cjs 输出目录 1060x692 cat home day [--section=coach,cabin,ride,seats,signs,bench,hardware] [--fine] [--compare]
// 实车素材复核。用正式行车、车站和主角，跟随上车、换座、起立、步行；补拍同帧移动的检视镜头。
// --probe 导出正侧肩、低头与尾尖接触，--pan 导出坐席环视动画，--perf 实测行驶时提交耗时。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,size='1060x692',species='cat',station='home',light='day',...args]=process.argv.slice(2);
if(!out)throw Error('请指定独立证据目录');
fs.mkdirSync(out,{recursive:true});
const [vw,vh]=size.split('x').map(Number);
const flag=k=>args.includes('--'+k),param=(k,d)=>args.find(a=>a.startsWith('--'+k+'='))?.split('=')[1]??d;
const sections=param('section','coach,cabin,ride,seats').split(',');
const report={vw,vh,species,station,light,sections,frames:[],bad:[]};
const write=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
async function test(page){
  const options={vw,vh,species,station,light,sections,probe:flag('probe'),pan:flag('pan'),perf:flag('perf'),compare:flag('compare'),
    fine:!flag('fast'),id:+param('id','6'),season:param('season','spring')};
  const labels=await page.evaluate(async({vw,vh,species,station,light,sections,probe,pan,perf,compare,fine,id,season})=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,G=P.g3,A=P.AIRWAYS,T=P.TIDEWAY,R=P.TIDE_RIDE,C=P.TIDE_CAR;
    const st=T.stop(station),trip=D.tideTrip,track=P.TIDE_TRACK;
    if(!G.init()||!await G.fullWorld())throw Error('无法初始化视口');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    const {sin,cos,atan2,abs,hypot,PI,max,min,round}=Math,turn=a=>atan2(sin(a),cos(a));
    await Promise.all([A.warm(station),...T.stops.map(s=>P.HORIZON.prepare(s.id).ready)]);
    Object.assign(P.G.save.settings,{fpHands:true,fpFull:true,fpAdaptive:false,fpMouse:false,fpKeysHide:true,
      fpQ:fine?'fine':'balanced',fpFov:76,fpDist:0,fpSpeed:1,worldHigh:false,islePix:false,sound:false,quiet:true,
      weather:light==='rain'?'rain':'sun',seasonFix:season});
    P.G.save.flags.journalWelcome=1;
    const env=P.env.get(),phase=light==='rain'?'dusk':light,rain=light==='rain'?.873:0;
    const hour=({day:12.21,dusk:17.94,night:22.6,dawn:6.32})[phase];
    P.env.get=()=>({...env,season,holiday:null,time:{...env.time,season,hour,phase,minutes:Math.floor(hour*60),
      light:phase==='day'?1:phase==='night'?.08:.46,rise:6,set:18.15},
      fx:{cloud:.123+.78*rain,dark:rain*.51,rain,wind:.21+.69*rain,snow:0}});
    P.season=()=>season;
    P.JOURNEY.enter(true);
    if(I.dest()!==st.id)I.travel(st.id);
    const fp=I.fpState();
    if(species!=='cat'){
      const p=P.Pet.create(species,P.SPECIES[species].coats[0],'乘客');
      Object.assign(fp.p.d,{species,coat:p.d.coat});fp.p.pal=p.pal;
    }
    D.rebuild();
    const start=performance.now();
    track.prepare(st,season,false,true);
    while(!track.ready(st,season,false)){
      if(performance.now()-start>24000)throw Error('未装配完整车辆、车站和轨道');
      await new Promise(r=>setTimeout(r,19));
    }
    const actor=I.fpState().p;
    if(actor.d.species!==species)throw Error('测试乘客错误 '+actor.d.species);
    const at=(base,x,y,z)=>P.TIDE_VIEW.where(base,[x,y,z]);
    function view(base,from,to,fov=1.064){
      const eye=at(base,...from),q=at(base,...to);
      return {eye,yaw:atan2(q[1]-eye[1],q[0]-eye[0]),pitch:atan2((q[2]-eye[2])/T.K,hypot(q[0]-eye[0],q[1]-eye[1])),third:10,fov};
    }
    function update(f,test,seconds=90,input){
      let n=0;
      while(!test()&&n++<=seconds*60)R.step(f,1/60,input);
      if(!test())throw Error('未走到预期位置 '+JSON.stringify(R.save(f)));
    }
    function init(seat=id){
      const f=R.start(st);f.view='eyes';f.pitch=-.086;
      R.use(f,'window',seat);
      return f;
    }
    const settled=(seat=id)=>{
      const f=init(seat);
      update(f,()=>f.sit===1);
      update(f,()=>f.phase==='run'&&f.timer>f.leg.run.duration*.34);
      return f;
    };
    const rows=[];
    const shoot=(key,f,from,to,angle)=>{
      const s=R.save(f),lens=from?view(f.train,from,to,angle):null;
      const q=R.restore(s);
      if(!q||q.seat!==f.seat||q.bench!==f.bench||abs(q.sit-f.sit)>1e-5||
          hypot(q.x-f.x,q.y-f.y,q.train.x-f.train.x,q.train.y-f.train.y)>.001)
        throw Error('镜位存取失败 '+key+' '+JSON.stringify(s));
      rows.push({key,s,lens});
    };
    if(sections.includes('hardware')){
      // 同一趟正常出发、起速、匀速、制动、停车。除了架机，没有给车轮和仪表另设姿态。
      const f=init();
      update(f,()=>f.sit===1);
      const face=(key,f,e=1)=>{
        const dir=([x,y,z])=>[x*e,y*e,z];
        shoot('console-'+key,f,dir([7.909,1.094,6.918]),dir([9.116,1.576,5.466]),1.094);
        shoot('gauge-'+key,f,dir([8.514,1.271,6.681]),dir([9.268,1.49,5.928]),.922);
      };
      face('park',f);
      for(const [name,t] of [['depart',f.leg.run.accel*.449],['full',f.leg.run.duration*.392],
        ['brake',f.leg.run.duration-f.leg.run.accel*.442],['crawl',f.leg.run.duration-.973]]){
        update(f,()=>f.phase==='run'&&f.timer>=t);
        face(name,f);
        if(name==='full'){
          face('inactive',f,-1);
          shoot('headboard',f,[14.379,-3.959,7.572],[9.021,-.312,7.819],.993);
          shoot('canopy',f,[12.256,-4.442,9.79],[8.451,-.746,12.064],.862);
          shoot('shade',f,[6.923,.744,9.442],[9.801,-.754,11.687],1.173);
          shoot('crest3q',f,[14.315,2.21,5.068],[9.742,-.164,4.276],.824);
          shoot('drive-apron',f,[7.694,-.983,5.947],[9.203,1.461,4.177],.731);
          shoot('bolster',f,[6.574,-4.949,1.149],[6.803,-1.717,1.377],.716);
          shoot('brakeshoe',f,[8.81,-3.89,.89],[7.896,-1.724,1.144],.688);
          shoot('power',f,[9.579,.63,.672],[8.067,.392,1.25],.915);
          shoot('battery',f,[2.74,-5.143,.613],[3.889,-1.913,1.683],.894);
          shoot('compression',f,[-2.294,-4.443,10.914],[-.447,-3.064,12.213],.956);
          shoot('hip-rail',f,[1.22,.827,8.517],[2.812,-3.76,8.859],1.089);
        }
      }
      update(f,()=>!f.moving);
      face('arrival',f);
    }
    if(sections.includes('coach')){
      const f=settled();
      shoot('bow',f,[18.8,-12.2,8.96],[1.58,0,6.8],.718);
      shoot('aft',f,[-19.5,9.13,6.61],[-2.71,0,5.18],.792);
      shoot('broad',f,[-2.99,-19.7,7.05],[0,0,6.66],.774);
      shoot('shed',f,[13.41,-10.24,28.46],[3.337,0,10.1],.843);
      shoot('crest',f,[12.711,-1.75,4.967],[9.682,-.238,4.29],.949);
      shoot('bell',f,[12.93,2.46,12.13],[9.72,0,12.64],.781);
      shoot('tread',f,[8.441,-5.668,1.61],[6.814,-1.816,1.69],.868);
      shoot('spring',f,[-7.193,-4.347,.958],[-6.83,-1.832,1.69],.786);
      shoot('seams',f,[-4.582,-6.81,4.39],[-3.959,-3.14,4.45],.927);
      shoot('doors',f,[.833,-7.77,7.25],[0,-3.211,7.4],1.266);
      f.view='chase';shoot('chase',f);
      f.view='high';shoot('sky',f);
    }
    if(sections.includes('cabin')){
      const f=settled();
      shoot('aisle',f,[-6.86,-.34,7.511],[2.33,.34,7.26],1.317);
      shoot('helm',f,[5.857,-.34,7.14],[9.272,.72,6.3],1.187);
      shoot('dials',f,[7.928,.438,6.84],[9.213,1.49,5.85],.794);
      shoot('roof',f,[.468,-.421,8.771],[6.713,0,13.16],1.06);
      shoot('glass',f,[5.828,1.3,11.14],[3.428,0,12.35],.799);
      shoot('board',f,[.361,-.347,9.64],[0,2.88,12.51],.734);
      shoot('rail',f,[-.851,.414,6.793],[-1.684,2.905,5.915],.864);
      shoot('seat',f,[1.19,-.098,6.139],[3.755,-2,4.98],1.018);
      shoot('lap',f,[5.773,.139,7.29],[3.674,1.996,5.74],1.102);
      shoot('back',f,[1.641,.496,5.268],[3.728,2.22,5.438],1.163);
      shoot('braces',f,[5.281,-1.174,4.134],[3.641,-2.13,3.943],.943);
      shoot('twin',f,[5.393,.641,6.289],[5.408,-2.439,5.506],1.162);
    }

    if(sections.includes('signs')){
      const f=init();
      update(f,()=>f.sit===1);
      for(const side of [-1,1]){
        const from=[.056,0,10.86],to=[0,2.915*side,12.49];
        shoot('plate-'+(side<0?'sea':'land'),f,from,to,.58);
      }
      update(f,()=>f.phase==='run'&&f.timer>=f.leg.run.duration*.54);
      for(const side of [-1,1]){
        const from=[.056,0,10.86],to=[0,2.915*side,12.49];
        shoot('travel-'+(side<0?'sea':'land'),f,from,to,.58);
      }
    }
    if(sections.includes('bench')){
      const f=init();
      update(f,()=>f.y<=5.513);
      for(const index of [0,1]){
        R.use(f,index?'swap':'bench',index);
        for(const [name,v] of [['approach',.01],['half',.483],['rest',1]]){
          update(f,()=>f.bench===index&&f.sit>=v);
          const s=R.sitting(f),key='bench'+index+'-'+name;
          shoot(key,f);
          shoot(key+'-front',f,[s.x-1.639,s.y-3.429,6.239],[s.x,s.y-.34,5.72],1.044);
          shoot(key+'-end',f,[s.x+2.819,s.y-1.732,4.283],[s.x,s.y-.346,4.699],1.156);
        }
        const previous=fp.rail;
        fp.rail=f;f.lookYaw=f.lookPitch=0;
        try{
          trip.look(0,-1.31);
          shoot('bench'+index+'-knees',f);
          f.lookPitch=0;
          for(const d of [-1,1]){
            trip.look(8*d,-1.48);
            if(abs(f.lookYaw-d*112*PI/180)>1e-6)throw Error('候车凳回望越界');
            shoot('bench'+index+'-down'+d,f);
            trip.look(0,1.25);
            shoot('bench'+index+'-view'+d,f);
          }
        }finally{fp.rail=previous;}
        f.lookYaw=f.lookPitch=0;
      }
      R.use(f,'window',id);
      update(f,()=>f.sit===1&&f.seat===id);
      shoot('bench-return',f);
    }
    if(sections.includes('ride')){
      const f=init();
      update(f,()=>f.y<=5.914);shoot('platform',f);
      update(f,()=>f.y<3.19);shoot('step',f);
      update(f,()=>f.y<.086);shoot('inside',f);
      for(const p of [.018,.236,.38,.58,.79,1]){
        update(f,()=>f.sit>=p);
        const key='settle-'+String(round(100*p)).padStart(3,'0');
        shoot(key,f);
        const a=C.seats[f.seat],e=a.end,d=a.side;
        shoot(key+'-behind',f,[.67*e,-1.04*d,6.312],[4.136*e,1.599*d,5.856],.952);
        shoot(key+'-hip',f,[5.632*e,-.914*d,5.239],[e*4.249,d*1.717,4.586],1.147);
        if(probe)shoot(key+'-floor',f,[5.643*e,.916*d,3.616],[e*4.063,d*2.26,3.67],1.191);
      }
      shoot('plate',f,[.217,-.217,10.88],[0,2.913,12.54],.711);
      update(f,()=>f.phase==='close');
      for(const value of [1,.765,.374,.134,0]){
        update(f,()=>f.door<=value);
        const key='shut-'+String(round(value*100)).padStart(3,'0');
        shoot(key,f,[.146,-1.731,7.35],[0,3.181,7.351],1.013);
      }
      update(f,()=>f.moving&&f.timer>f.leg.run.duration*.15);
      shoot('watch',f);
      R.use(f,'swap');
      update(f,()=>f.sit<.427);shoot('rise',f);
      update(f,()=>f.seat<0);shoot('swap-start',f);
      update(f,()=>abs(f.y)<.214);shoot('swap-cross',f);
      update(f,()=>f.sit===1);shoot('swap-arrive',f);
      if(f.seat===id)throw Error('未能走到另一侧座位');
      R.use(f,'stand');update(f,()=>f.seat<0);
      f.yaw=turn(-Math.sign(f.y)*PI*.5);
      update(f,()=>abs(f.y)<.03,4,{forward:1});
      f.yaw=0;
      update(f,()=>f.x>8.12,9,{forward:1});
      shoot('forward',f);f.lookPitch=-.479;shoot('helm-down',f);
      f.lookPitch=0;f.yaw=PI;
      update(f,()=>f.x<.23,8,{forward:1});shoot('standing',f);
      update(f,()=>f.x<-8.12,8,{forward:1});shoot('reverse',f);
    }
    if(sections.includes('seats')){
      for(const s of C.seats){
        const f=settled(s.id);shoot('seat-'+s.id,f);
        f.lookYaw=turn(s.side*PI*.5-s.yaw);shoot('side-'+s.id,f);
        if(probe){
          f.lookPitch=-1.239;f.lookYaw=0;shoot('knees-'+s.id,f);
          f.lookPitch=0;
          shoot('shoulder-'+s.id,f,[5.306*s.end,.348*s.side,7.064],[s.x,s.y,5.888],1.241);
        }
      }
    }
    if(pan){
      const f=settled(),previous=fp.rail,edge=112*PI/180;
      try{
        // 从真实按键入口送入超过一整圈的增量。就座肩线不穿过后颈，站起转身仍可整圈。
        const near=(x,y)=>{if(abs(turn(x-y))>1e-6)throw Error('环视差值 '+(x-y));};
        const manual=R.start(st,{auto:false});
        Object.assign(manual,{view:'eyes',lookYaw:0,lookPitch:0});
        fp.rail=manual;
        const heading=manual.yaw;
        for(let i=1;i<=63;i++){trip.look(.167,0);near(manual.yaw,heading+.167*i);}
        const automatic=init();
        Object.assign(automatic,{lookYaw:0,lookPitch:0});
        fp.rail=automatic;trip.look(-8,0);near(automatic.lookYaw,-edge);
        trip.look(8,0);near(automatic.lookYaw,edge);
        fp.rail=f;
        Object.assign(f,{lookYaw:0,lookPitch:0});
        trip.look(-8,0);
        for(let i=0;i<=24;i++){
          if(i)trip.look(edge/12,0);
          near(f.lookYaw,edge*(i/12-1));
          f.lookPitch=-.839*sin(PI*i/12)**4;
          shoot('pan'+String(i).padStart(2,'0'),f);
          R.step(f,1/30);
        }
        for(const side of [-1,1]){
          trip.look(8*side,-4);near(f.lookYaw,edge*side);
          shoot('down'+side,f);
          trip.look(0,4);shoot('up'+side,f);
          f.lookPitch=0;
          // 读入旧角度时应与手动到极限完全一致。
          f.lookYaw=PI*side;shoot('saved'+side,f);
        }
      }finally{fp.rail=previous;}
    }
    const cv=document.createElement('canvas');cv.width=vw;cv.height=vh;
    const ctx=cv.getContext('2d',{willReadFrequently:true});
    const frame=(f,view)=>trip.render(f,{vw,vh},1/60,{scale:1,view});
    // 同一个镜位和时间，替换乘客这一项重复渲染。两个画面分开读取，检查索引批次
    // 与逐面展开是否真在车上同一位置，车体的旋转、灯光、脚影和玻璃依旧留在原场景。
    let batchCheck=null,previous=null,captured=null;
    if(compare){
      const original=C.passenger,draw=G.draw;
      C.passenger=(m,v,first)=>{
        captured=new G.Mesh();
        // 普通网格没有衣物局部经纬这一额外通道。用原模板的索引展平并补入它，
        // 否则同一件衣服只有索引路径有织纹，低头看裤腿会误判成角色偏位。
        captured.cloth=[];
        captured.capturePet=function(t){
          if(t.linen)this.cloth.push({base:this.p.length,indices:t.I,linen:t.linen});
          return false;
        };
        original(captured,v,first);
        return original(m,v,first);
      };
      G.draw=function(list,settings){
        if(!captured||!settings.tide)return draw(list,settings);
        const raw=captured;captured=null;
        const actor=list.find(a=>a?.site&&a?.actors?.length&&a?.feet?.length);
        if(!actor)throw Error('乘客未进入索引绘制批次');
        const plain=G.upload(raw,previous,true);previous=plain;
        const old=Object.create(plain);
        old.site=actor.site;old.noShadow=actor.noShadow;old.bounds=old.globeRanges=null;
        const {c,s,x,y,z}=old.site;
        if(actor.feet?.length!==raw.feet?.length)throw Error('脚下影子数量有误');
        let drift=0;
        raw.feet.forEach(([u,v,h,size,yaw,quad,pads],i)=>{
          const a=actor.feet[i],delta=a[4]-yaw-atan2(s,c);
          drift=max(drift,hypot(x+u*c-v*s-a[0],y+u*s+v*c-a[1],z+h-a[2],turn(delta)));
          if(a[3]!==size||a[5]!==quad||a[6]?.length!==pads?.length)throw Error('接地系数有误');
          pads?.forEach(([u,v,h,r,w],j)=>{
            const b=a[6][j];
            drift=max(drift,hypot(x+u*c-v*s-b[0],y+u*s+v*c-b[1],z+h-b[2],r-b[3],w-b[4]));
          });
        });
        if(drift>1e-6)throw Error('脚下影子脱离乘客 '+drift);
        old.feet=actor.feet;
        const weave=new Float32Array(raw.p.length);
        for(const {base,indices,linen} of raw.cloth){
          for(let i=0;i<indices.length;i++){
            const j=3*indices[i],k=base+3*i;
            weave[k]=linen[j];weave[k+1]=linen[j+1];weave[k+2]=linen[j+2];
          }
        }
        gl.bindVertexArray(plain.vao);
        const buf=plain.bufs[6]||=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,weave,gl.STREAM_DRAW);
        gl.enableVertexAttribArray(10);gl.vertexAttribPointer(10,3,gl.FLOAT,false,0,0);
        gl.bindVertexArray(null);
        const a=draw(list.map(s=>s===actor?old:s),settings);
        ctx.clearRect(0,0,vw,vh);ctx.drawImage(a,0,0,vw,vh);
        const A=ctx.getImageData(0,0,vw,vh).data;
        const b=draw(list,settings);
        ctx.clearRect(0,0,vw,vh);ctx.drawImage(b,0,0,vw,vh);
        const B=ctx.getImageData(0,0,vw,vh).data;
        let changed=0,delta=0,peak=0;
        for(let i=0;i<A.length;i+=4){
          const d=max(abs(A[i]-B[i]),abs(A[i+1]-B[i+1]),abs(A[i+2]-B[i+2]));
          if(d>2)changed++;
          delta+=d;peak=max(peak,d);
        }
        batchCheck={groups:actor.actors.length,triangles:raw.p.length/9,clothes:raw.cloth.length,drift,peak,changed,mae:delta/(vw*vh)};
        return b;
      };
    }
    window.tideCarShot=idx=>{
      batchCheck=null;
      const {key,s,lens}=rows[idx],f=R.restore(s);
      f.layer=f.st.key;f.blend=1;
      const t=performance.now(),image=frame(f,lens),dt=performance.now()-t;
      ctx.clearRect(0,0,vw,vh);ctx.drawImage(image,0,0,vw,vh);
      const a=ctx.getImageData(0,0,vw,vh).data;
      let black=0,empty=0,n=0,sum=0;
      for(let i=0;i<a.length;i+=44){
        const l=a[i]*.24+a[i+1]*.626+a[i+2]*.134;
        if(l<7)black++;
        if(a[i+3]<90)empty++;
        sum+=l;n++;
      }
      const err=gl.getError(),jump=hypot(...f.pupil.map((v,i)=>v-f.global.eye[i]));
      if(err||gl.isContextLost()||!f.batches||f.global.third<.5&&jump>.0001)
        throw Error('帧失败 '+JSON.stringify({key,err,jump,n:f.batches}));
      if(compare&&!batchCheck)throw Error('缺少同帧对照 '+key);
      const rest=R.sitting(f)||C.seats[f.seat];
      if(rest&&f.sit===1&&f.global.third<.5){
        const yaw=R.frame(f).base.yaw+rest.yaw+max(-112*PI/180,min(112*PI/180,f.lookYaw||0));
        if(abs(turn(f.global.yaw-yaw))>1e-5)throw Error('回望角与座向不合 '+key);
      }
      return {key,dt,batchCheck,x:f.x,y:f.y,seat:f.seat,bench:f.bench,sit:f.sit,s:f.train.s,door:f.door,stage:f.phase,
        time:f.timer,speed:f.train.speed,dir:f.dir,trucks:f.train.trucks.map(v=>v.yaw),
        frames:f.batches,eye:f.global,pupil:f.pupil,score:sum/n,black:black/n,empty:empty/n,
        png:cv.toDataURL('image/png').split(',')[1]};
    };
    window.tideCarSpeed=()=>{
      const f=settled(),costs=[];
      for(let i=0;i<108;i++){
        const t=performance.now();
        R.step(f,1/60);
        frame(f,null);
        const ms=performance.now()-t;
        if(i>11)costs.push(ms);
        if(!(i%8))gl.finish();
      }
      gl.finish();
      costs.sort((a,b)=>a-b);
      return {n:costs.length,p50:costs[47],p95:costs[91],avg:costs.reduce((a,b)=>a+b)/costs.length};
    };
    return {driver,n:rows.length,worker:track.worker,boot:performance.now()-start};
  },options);
  report.driver=labels.driver;report.boot=labels.boot;report.worker=labels.worker;
  for(let i=0;i<labels.n;i++){
    const row=await page.evaluate(k=>window.tideCarShot(k),i);
    fs.writeFileSync(path.join(out,row.key+'.png'),Buffer.from(row.png,'base64'));
    delete row.png;report.frames.push(row);
    if(row.black>.89||row.empty>.017||row.batchCheck?.peak>2||row.batchCheck?.mae>.001)report.bad.push(row.key);
    write();
  }
  if(options.perf)report.performance=await page.evaluate(()=>window.tideCarSpeed());
  write();
  assert(!report.bad.length,JSON.stringify(report.bad));
  return {driver:labels.driver,frames:labels.n,worker:labels.worker,performance:report.performance};
}
runPlaytest(test,{viewport:{width:vw,height:vh},async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(e=>{console.error(e);write();process.exitCode=1;});
