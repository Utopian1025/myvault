// 传送门的插图直接取自游戏相机，去掉 HUD，不用另一个渲染器复刻。
// 用法 node scripts/render-postcards.cjs [farm,garden,...] [out]
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs');
const out=path.resolve(process.argv[3]||'renderer/art/routes');
const names=process.argv[2]?.split(',');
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
    PP.env.get=()=>({...e,time:{...e.time,phase:'day'},fx:{}});
    PP.season=()=>'summer';
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpHands:false,fpFull:true,fpMouse:false,isleBg:true,fpQ:'fine',islePix:false,fpMap:false,fpDist:0});
    PP.setView('isle');I.sync();I.fpStart();
    const canvas=document.createElement('canvas');canvas.width=P.G.W;canvas.height=P.G.H;
    window.routeFrame=()=>{const c=canvas.getContext('2d');I.renderBack(c);I.renderFront(c);};
    return PP.DEST.LIST;
  });
  let count=0;
  for(const id of ids){
    if(names&&!names.includes(id))continue;
    const src=await page.evaluate(async id=>{
      const I=PP.isle;
      if(!(await PP.HORIZON.prepare(id).ready))throw Error('missing horizon '+id);
      if(id==='garden')PP.econ.E().farm=['tomato','carrot','cabbage','pumpkin','tulip','corn'].map(crop=>({crop,water:2,t0:Date.now()-86400000}));
      I.travel(id);
      const f=I.fpState();
      const [u,v,z,yaw,pitch]=({
        metro:[23.6,42,2.35,-1.464,-.087],brook:[24.75,36.5,4.09,-1.508,-.215],
        farm:[20,39,2.3,-1.12,-.06],garden:[21.6,33.1,4.9,-1.69,-.37],
        orchard:[18.1,37,2,-1.37,-.11],pasture:[23,38.9,1,-1.29,-.2],
        lake:[23,39,4,-1.62,-.26],beach:[24,43.5,1.25,-1.720796,0],sea:[24,43.5,1.25,-1.615796,0],
        mountain:[23,39,3,-1.88,-.12],desert:[20.1,36.2,6,-1.68,-.34],
        forest:[23.4,38.05,1,-1.44,-.18],jungle:[24,40,3,-1.56,-.23],
        meadow:[24,39,1.6,-1.6,-.23],cave:[24,38,3,-1.97,-.17],
        academy:[23,40,1,-1.1,.12],undergrove:[23,39,1,-1.57,-.06]
      })[id]||[22.7,39,2,-1.26,-.16];
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw,pitch,camZ:z,camD:0,last:performance.now(),vz:0,air:false,fade:0,auto:null,_cam:null});
      routeFrame();f.last=performance.now();routeFrame();
      const source=PP.g3.canvas(),c=document.createElement('canvas');
      c.width=704;c.height=Math.round(c.width*source.height/source.width);
      const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(source,0,0,c.width,c.height);
      const pixels=x.getImageData(0,0,c.width,c.height).data;
      if(pixels.filter((n,i)=>i%4===3&&n>0).length<c.width*c.height*.80)throw Error(id+' 没有画面');
      return c.toDataURL('image/webp',.92).split(',')[1];
    },id);
    const bytes=Buffer.from(src,'base64');
    if(bytes.toString('ascii',8,12)!=='WEBP'||bytes.length<3000)throw Error('empty '+id);
    fs.writeFileSync(path.join(out,id+'.webp'),bytes);count++;
    console.error(id,bytes.length);
  }
  if(count!==(names||ids).length)throw Error('a route was missed');
  return count;
},opts).catch(e=>{console.error(e);process.exitCode=1;});
