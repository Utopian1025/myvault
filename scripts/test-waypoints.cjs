// 逐地同机位摄影。记录默认入场、拐弯、近院、回门与侧景中实际落脚点和三角面数。
// node scripts/test-waypoints.cjs <out> [all|forest,sea,…] [spring|winter,…] [day|dusk|night] [WxH] [按需 entry,bend,near,back,edge]
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir,areas='all',season='spring',light='day',size='984x635',list='entry,bend,near,back,edge']=process.argv.slice(2);
if(!dir)throw Error('需要单独的验收目录');
const out=path.resolve(dir),[width,height]=size.split('x').map(Number);
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const ids=await page.evaluate(async ({season,light})=>{
    const P=window.PP,I=P.isle,s=P.G.save.settings;
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('场景材质加载失败');
    Object.assign(s,{fpKeysHide:true,fpHands:false,fpFull:true,fpMouse:false,isleBg:true,fpQ:'fine',fpAdaptive:false,
      fpFov:75,fpDist:0,islePix:false,fpMap:false,seasonFix:season,weather:'sunny'});
    const e=P.env.get(),hour={day:10.37,dusk:17.93,night:21.22}[light],l={day:1,dusk:.47,night:.07}[light];
    P.env.get=()=>({...e,season,holiday:null,time:{...e.time,hour,phase:light,light:l,rise:6,set:18.15},fx:{}});
    P.season=()=>season;
    P.G.save.flags.journalWelcome=1;
    if(!P.JOURNEY.enter(true))throw Error('展开世界失败');
    const canvas=document.createElement('canvas');canvas.width=P.G.W;canvas.height=P.G.H;
    const c=canvas.getContext('2d');
    window.landFrame=()=>{ I.renderBack(c);I.renderFront(c); };
    return P.DEST.LIST;
  },{season,light});
  const report={season,light,width,height,sites:{}};
  for(const id of areas==='all'?ids:areas.split(',')){
    if(!ids.includes(id))throw Error('未知地点 '+id);
    const {shots,info}=await page.evaluate(async ({id,list})=>{
      const I=PP.isle,D=PP.DEST,T=I.fpDebug;
      if(!await PP.HORIZON.prepare(id).ready)throw Error('远景加载失败 '+id);
      const start=performance.now();
      I.travel(id);
      if(I.dest()!==id)throw Error('前往失败 '+id);
      const f=I.fpState(),r=D.roads(id),sp={...f.q,yaw:f.yaw},g=D.GATE,aim=D.landmark(id);
      const near=(u,v)=>{
        for(let j=0;j<=9;j++)for(let i=0;i<(j?12:1);i++){
          const x=u+j*.24*Math.cos(i*Math.PI/6),y=v+j*.24*Math.sin(i*Math.PI/6),gz=D.walkZ(id,x,y),
          q=T.surf(x,y,gz+1.9);
          if(!Number.isFinite(q.z)||q.z<gz-2.5||q.z>gz+1.9||T.why(x,y,q.z).length)continue;
          return [x,y,q.z];
        }
        return null;
      };
      const info={ms:Math.round(performance.now()-start),tris:T.cpu().p.length/9,views:{}},shots={};
      const road=r.map(p=>Array.isArray(p)?p:[p.u,p.v]).filter(p=>p.every(Number.isFinite));
      const a=road.find(p=>p[1]<40.8) || road[2] || [24,40];
      const b=road.at(-1)||[aim.u,aim.v+5.5],c=road[Math.max(0,road.indexOf(a)+1)]||b;
      const plans={
        entry:[sp.u,sp.v,sp.yaw,-.095],
        bend:[...a,Math.atan2(c[1]-a[1],c[0]-a[0]),-.105],
        near:[...b,Math.atan2(aim.v-b[1],aim.u-b[0]),.026],
        grain:[16.79,34.996,Math.atan2(33-34.996,13-16.79),-.486],
        grainClose:[15.137,33.886,Math.atan2(-.886,-2.137),-.869],
        villager:[19.688,33.393,-1.696,-.178],
        villager2:[17.271,31.098,-2.029,-.271],
        villager3:[18.828,29.338,-3.072,-.351],
        chamber:[30,29.373,-Math.PI/2,-.113],
        porch:[30,33.477,-Math.PI/2,-.126],
        windowE:[29.946,28.227,-.051,-.219],
        windowW:[29.946,28.227,Math.PI,-.219],
        lateral:[35.754,34.377,-2.261,.066],
        back:[sp.u,sp.v,Math.atan2(g.v-sp.v,g.u-sp.u),.057],
        edge:[...a,Math.atan2(c[1]-a[1],c[0]-a[0])+(id.length%2?-1:1)*1.24,-.227],
      };
      for(const key of list.split(',')){
        const [u,v,yaw,pitch]=plans[key];
        const coords=key==='entry'||key==='back'?[sp.u,sp.v,sp.z]:near(u,v);
        if(!coords||![...coords,yaw,pitch].every(Number.isFinite))throw Error(id+' '+key+' 没有找到站位 '+JSON.stringify({aim,r,plans}));
        const [x,y,z]=coords;
        Object.assign(f.q,{u:x,v:y,z,lv:1});
        Object.assign(f,{yaw,pitch,camZ:z,camD:0,last:performance.now(),vz:0,air:false,fade:0,auto:null,_cam:null});
        landFrame(); f.last=performance.now();landFrame();
        const source=PP.g3.canvas(),canvas=document.createElement('canvas');
        canvas.width=source.width;canvas.height=source.height;
        const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0);
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let n=0,s=0,s2=0;
        for(let j=0;j<pixels.length;j+=128){
          if(pixels[j+3]<190)continue;
          const z=(pixels[j]+pixels[j+1]*2+pixels[j+2])/4;
          n++;s+=z;s2+=z*z;
        }
        const contrast=Math.sqrt(Math.max(0,s2/n-(s/n)**2));
        if(n<pixels.length*.7/128||contrast<3)throw Error(id+' '+key+' 画面不完整');
        shots[key]=canvas.toDataURL('image/jpeg',.934).split(',')[1];
        info.views[key]={at:[f.q.u,f.q.v,f.q.z,f.yaw,f.pitch].map(x=>+x.toFixed(3)),mean:+(s/n).toFixed(1),sd:+contrast.toFixed(1),size:[canvas.width,canvas.height]};
      }
      return {shots,info};
    },{id,list});
    for(const [key,bytes] of Object.entries(shots))fs.writeFileSync(path.join(out,id+'-'+key+'.jpg'),Buffer.from(bytes,'base64'));
    report.sites[id]=info;
    fs.writeFileSync(path.join(out,'views.json'),JSON.stringify(report,null,2));
    console.error(id,info.tris,info.ms,Object.keys(shots).length);
  }
  return {count:Object.keys(report.sites).length,views:list.split(',').length,light,season};
},{viewport:{width,height},setup:async page=>page.addInitScript(()=>{
  window.requestAnimationFrame=()=>0;
  let n=1234567;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
})}).catch(e=>{console.error(e);process.exitCode=1;});
