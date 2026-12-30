// 传送门的插图直接取自游戏相机，去掉 HUD，不用另一个渲染器复刻。
// 用法 node scripts/render-postcards.cjs [farm,garden,...] [out]
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs');
const out=path.resolve(process.argv[3]||'renderer/art/routes');
const names=process.argv[2]&&process.argv[2]!=='all'?process.argv[2].split(','):null;
const survey=process.argv.includes('--survey');
// 可带 --views=文件.json，按场景分别试站位。每项为 [u,v,yaw,pitch,可选视场角]，坐标全是场景中的实地位置。
const sourcePlan=process.argv.find(a=>a.startsWith('--views='))?.slice(8);
const plan=sourcePlan?JSON.parse(fs.readFileSync(sourcePlan,'utf8')):{};
if(sourcePlan&&!survey)throw Error('指定候选取景点需要 --survey');
// 0 为取景点，1 为实际到达视点，2 为从到达处再走两步。均来自游戏主渲染器。
const chosen={"metro":0,"forest":0,"farm":0,"jungle":1,"savanna":0,"desert":1,"mountain":0,"academy":2,"lake":0,"beach":1,"sea":1,"snow":1,"antarctic":0,"garden":0,"orchard":0,"pasture":0,"coffee":1,"brook":0};
const opts={viewport:{width:800,height:547},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  async setup(page){await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=1431;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });}};
runPlaytest(async page=>{
  fs.mkdirSync(out,{recursive:true});
  const ids=await page.evaluate(async()=>{
    const P=PP,I=P.isle;
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('无法取得完整场景材质');
    const e=PP.env.get();
    PP.env.get=()=>({...e,season:'summer',holiday:null,date:new Date(2026,5,18,14,15),
      time:{...e.time,phase:'day',hour:14.25,light:1,rise:6,set:18},weather:{...e.weather,kind:'clear'},fx:{}});
    PP.season=()=>'summer';
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpHands:false,fpFull:true,fpMouse:false,isleBg:true,fpQ:'fine',fpAdaptive:false,fpFov:75,islePix:false,fpMap:false,fpDist:0});
    PP.setView('isle');I.sync();I.fpStart();
    const canvas=document.createElement('canvas');canvas.width=P.G.W;canvas.height=P.G.H;
    window.routeFrame=()=>{const c=canvas.getContext('2d');I.renderBack(c);I.renderFront(c);};
    return PP.DEST.LIST;
  });
  let count=0;
  for(const id of ids){
    if(names&&!names.includes(id))continue;
    const src=await page.evaluate(async ({id,survey,take,extra})=>{
      const I=PP.isle;
      if(!(await PP.HORIZON.prepare(id).ready))throw Error('missing horizon '+id);
      if(id==='garden')PP.econ.E().farm=['tomato','carrot','cabbage','pumpkin','tulip','corn'].map(crop=>({crop,water:2,t0:Date.now()-86400000}));
      I.travel(id);
      const f=I.fpState(),D=I.fpDebug;
      D.nav();
      const [u,v,yaw,pitch,lens=75]=({
        metro:[24.2,42,-1.74,-.11,73],brook:[24.75,36.5,-1.508,-.215],
        farm:[25.55,43.84,-1.33,.213,70],garden:[21.23,36.71,-1.463,-.087,69],
        orchard:[24.94,36.57,-1.729,-0.113],pasture:[18.84,40.22,-1.81,-0.136],
        lake:[26.4,39.84,-1.974,-0.094],beach:[24,43.5,-1.720796,0],sea:[24,43.5,-1.615796,0],
        mountain:[23,41.6,-1.455,-0.062],desert:[20.1,36.2,-1.68,-.34],
        forest:[28.8,38.645,-1.976,-.008,78],jungle:[24,40,-1.56,-.23],
        antarctic:[24,41.64,-1.64,-0.105],
        academy:[23,40,-1.1,.12]
      })[id]||[22.7,39,-1.26,-.16];
      const sp=PP.DEST.spawn(id),shots=[];
      const options=[[u,v,yaw,pitch,lens],[sp.u,sp.v,sp.yaw,-.122],[24,41,sp.yaw,-.082]];
      const views=survey&&extra?extra:survey?options:[options[take]||options[0]];
      for(const [u,v,yaw,pitch,lens=75] of views){
        if(![u,v,yaw,pitch,lens].every(Number.isFinite)||Math.abs(pitch)>1.3||lens<50||lens>110)
          throw Error(id+' 取景参数错误');
        PP.G.save.settings.fpFov=lens;
        // 取跑图时真正站立的体素平面，检查脚底和相机净空。
        const floor=PP.DEST.walkZ(id,u,v),z=D.surf(u,v,floor+1.54).z;
        if(!Number.isFinite(z)||D.bodyHits(u,v,z,7.8)){
          const message='取景点不能站立 '+[id,u,v,z,floor];
          if(!survey)throw Error(message);
          console.info('PLAYTEST '+message);
        }
        Object.assign(f.q,{u,v,z,lv:1});
        Object.assign(f,{yaw,pitch,camZ:z,camD:0,last:performance.now(),vz:0,air:false,fade:0,auto:null,_cam:null});
        routeFrame();f.last=performance.now();routeFrame();
        const source=PP.g3.canvas(),c=document.createElement('canvas');
        c.width=704;c.height=Math.round(c.width*source.height/source.width);
        const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(source,0,0,c.width,c.height);
        const pixels=x.getImageData(0,0,c.width,c.height).data;
        if(pixels.filter((n,i)=>i%4===3&&n>0).length<c.width*c.height*.80)throw Error(id+' 没有画面');
        shots.push(c.toDataURL('image/webp',.89).split(',')[1]);
      }
      return shots;
    },{id,survey,take:chosen[id]||0,extra:plan[id]});
    for(const [i,row] of src.entries()){
      const bytes=Buffer.from(row,'base64');
      if(bytes.toString('ascii',8,12)!=='WEBP'||bytes.length<3000)throw Error('empty '+id);
      fs.writeFileSync(path.join(out,id+(i?'-'+i:'')+'.webp'),bytes);
      if(!i){count++;console.error(id,bytes.length);}
    }
  }
  if(count!==(names||ids).length)throw Error('a route was missed');
  return count;
},opts).catch(e=>{console.error(e);process.exitCode=1;});
