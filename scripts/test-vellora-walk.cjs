// 维洛拉十处住宅和听风廊。从港口出生点全程导航，先在屋外看再进屋核对实体拾取，最后走回门口。
// node scripts/test-vellora-walk.cjs [目录] [宽度] [day|dusk|night] [summer|winter]
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs');
const [directory='',size,phase='day',season='summer']=process.argv.slice(2);
const modes=[];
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
    const Q=PP.QUARTER;
    await snap('approach');
    D.nav();
    const targets=['sheaf','glen','cistern','woodside','courtyard','potter','windArch','glazier','ringer','quay','stone'];
    async function walk(s,key,aim=false,indoors=false){
      const start={...f.q},touches=[];
      const [x,y]=s.stand??[s.u,s.v];
      D.walkAddress(s);
      let i=0,hits=0,air=0;
      for(;i<3000&&(f.auto||f.mapGoal);i++){
        D.tick(1/30);
        const {u,v,z}=f.q;
        if(f.q.lv!==1||f.fade||f.swim||D.bodyHits(u,v,z+.096,7.68)){
          hits++;
          if(touches.length<3)touches.push([i,u,v,z,D.why(u,v,z)]);
        }
        if(f.air)air++;
      }
      const end={...f.q},d=Math.hypot(x-end.u,y-end.v);
      const pk=await snap(key,f.yaw,f.pitch,aim);
      const inside=Q.within(f.q.u,f.q.v)?.id;
      const ok=hypotStatus()&&!hits&&(!indoors||inside===s.id)&&(!aim||s.pk===pk);
      function hypotStatus(){return d<.71&&!f.mapGoal&&!f.auto&&!f.swim&&!f.air&&end.lv===1;}
      const row={key,start,end,d,i,hits,touches,air,want:s.pk,pk,inside,ok};
      legs.push(row);if(!ok)failures.push(key);
    }
    for(const id of targets){
      const s=Q.find(id);
      if(!s)throw Error('地标缺失 '+id);
      if(s.pt){
        const [u,v]=s.uv(0,s.d+2.343);
        const choose=t=>{const [x,y]=s.uv(0,s.d+t);return D.navFree(1,x,y);};
        const r=[2.51,2.133,1.726,1.131].find(choose)||1.125;
        const [x,y]=s.uv(0,s.d+r);
        await walk({u:x,v:y,yaw:s.yaw,pitch:.264},'front-'+id);
      }
      await walk(s,'visit-'+id,true,!!s.pt);
      if(s.pt)await snap('inside-'+id,s.yaw-.595,-.117);
      if(s.pt&&phase==='night'){
        const sleeping=PP.WINDOWSILLS.resting(s,23*3600,new Set());
        if(sleeping.length!==s.household.length)throw Error('夜里缺席 '+s.id);
        for(const {p,bed} of sleeping){
          const [x,y,z]=bed.f(1,-.11,bed.z+1.446),a=x-f.q.u,b=y-f.q.v;
          await snap('night-'+p.id,Math.atan2(b,a),Math.atan2(z-f.q.z-7.2,2.45*Math.hypot(a,b)));
        }
      }
    }
    await walk({u:24,v:44.5,yaw:Math.PI/2,pitch:.12},'return-gate');
    return {legs,failures,shots};
  },{modes,phase,season,save:!!out});
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));
  const totals={count:result.legs.length,hits:result.legs.reduce((n,x)=>n+x.hits,0),visits:result.legs.filter(x=>x.want&&x.ok).length};
  console.log('walk',totals,result.failures);
  if(result.failures.length)throw Error('住区未过 '+result.failures.join(' '));
  return totals;
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
