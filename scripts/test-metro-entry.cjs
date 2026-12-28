// node scripts/test-metro-entry.cjs [证据目录] [视口宽]
// 仅在 playtest-browser 的空白档中定位到城堡门前。过门之后不再写入位置和朝向。
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/town/entry');
const width=Number(process.argv[3])||1380;
fs.mkdirSync(out,{recursive:true});
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height:Math.round(width*.59)+40},
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      const NativeDate=Date,start=Date.now(),at=new NativeDate(2026,6,14,14,23).getTime();
      window.Date=class extends NativeDate{
        constructor(...args){super(...(args.length?args:[at+NativeDate.now()-start]));}
        static now(){return at+NativeDate.now()-start;}
      };
    });
  }
};
async function main(page){
  console.log('开始准备城门');
  await page.evaluate(async()=>{
    const I=PP.isle,D=I.fpDebug;
    if(!PP.g3.init()||!await PP.g3.fullWorld())throw Error('无法载入完整相机与材质');
    const origin=PP.env.get();
    PP.env.get=()=>({...origin,holiday:null,time:{...origin.time,phase:'day',hour:14.4,light:1,rise:6,set:18},fx:{}});
    PP.season=()=>'summer';
    const S=PP.G.save.settings;
    Object.assign(S,{gateSel:'metro',fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,isleBg:true,fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:78,fpSpeed:1});
    PP.setView('isle');I.sync();I.fpStart();
    if(I.dest())throw Error('需从城堡出发');
    const f=I.fpState(),p=D.portalFrame(null),u=p.u-p.nx*2.41-p.ny*.13,v=p.v-p.ny*2.41+p.nx*.13,g=D.surf(u,v,p.z+2.1);
    if(!Number.isFinite(g.z)||D.bodyHits(u,v,g.z,7.8))throw Error('起点被遮挡');
    Object.assign(f.q,{u,v,z:g.z,lv:1});
    Object.assign(f,{yaw:Math.atan2(p.ny,p.nx),pitch:.123,air:false,vz:0,swim:false,under:false,auto:null,pose:null,crouch:false,crouchT:false,eyeH:null,camZ:null,_cam:null});
    f.keys.clear();D.doorPush(false);D.doorWalk();
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d');
    const gl=PP.g3.canvas().getContext('webgl2');
    window.gatePhoto=(card=false)=>{
      const f=I.fpState();
      if(card)S.fpHands=false;
      for(let i=0;i<2;i++){
        f.last=performance.now();ctx.clearRect(0,0,canvas.width,canvas.height);
        I.renderBack(ctx);I.renderFront(ctx);
      }
      if(f._herr||gl.isContextLost()||gl.getError())throw Error('门后画面异常 '+f._herr);
      const r=I.rect(),photo=document.createElement('canvas'),x=photo.getContext('2d'),src=PP.g3.canvas();
      if(card){
        photo.width=704;photo.height=Math.round(704*src.height/src.width);
        x.imageSmoothingQuality='high';x.drawImage(src,0,0,photo.width,photo.height);
      }else{
        photo.width=r.vw;photo.height=r.vh;x.drawImage(canvas,-r.vx0,-r.vy0);
      }
      S.fpHands=true;
      const media=photo.toDataURL(card?'image/webp':'image/jpeg',card?.912:.94).split(',')[1];
      return {media,dest:I.dest(),q:{...f.q},yaw:f.yaw,pitch:f.pitch,fade:f.fade||0,w:photo.width,h:photo.height};
    };
  });
  console.log('已站在城门前，等候维洛拉港的碰撞数据');
  for(let j=0;j<=960;j++){
    const s=await page.evaluate(()=>PP.isle.fpDebug.portalStatus());
    if(s.error||s.fallback||j===960)throw Error(JSON.stringify(s));
    if(s.ready){console.log('场景就绪',s);break;}
    await page.waitForTimeout(125);
  }
  await page.waitForTimeout(760);
  const photos=[];
  async function save(file,card=false){
    const {media,...data}=await page.evaluate(c=>gatePhoto(c),card);
    if(data.fade)throw Error('检测到过门黑屏 '+file);
    const bytes=Buffer.from(media,'base64');
    if(bytes.length<12000)throw Error('无有效画面 '+file);
    fs.writeFileSync(path.join(out,file+(card?'.webp':'.jpg')),bytes);photos.push({file,...data});
  }
  await save('castle');
  console.log('开始按住 W 走过门');
  await page.keyboard.down('w');
  const crossing=await page.evaluate(()=>{
    const I=PP.isle,D=I.fpDebug,f=I.fpState();
    if(!f.keys.has('f'))throw Error('W 键没有进入步行模式');
    let steps=0;
    for(;steps<240&&!I.dest();steps++){D.tick(1/60);D.doorWalk();}
    if(I.dest()!=='metro'||f.fade||D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))throw Error('到达维洛拉港失败');
    return {steps,point:{...f.q}};
  });
  await save('gate');
  // 到南门观景岔路后再走四米。前面是石阶和海湾，去各处需顺路转向。
  for(const target of [45.11,44.07,43.25,41.63,40.22,39.11]){
    await page.evaluate(target=>{
      const I=PP.isle,f=I.fpState(),D=I.fpDebug;
      for(let j=0;j<165&&f.q.v>target;j++){
        D.tick(1/60);
        if(f.fade||f.air||f.swim||I.dest()!=='metro'||D.bodyHits(f.q.u,f.q.v,f.q.z+.095,7.69))throw Error('穿行受阻 '+JSON.stringify(f.q));
      }
      if(f.q.v>target+.12)throw Error('没有走到指定位置 '+JSON.stringify(f.q));
    },target);
    await save('walk-'+Math.round(target));
    if(target>=38&&target<=45.2)await save('card-'+Math.round(target),true);
  }
  await page.keyboard.up('w');
  const report={crossing,photos};
  fs.writeFileSync(path.join(out,'entry.json'),JSON.stringify(report,null,2));
  return {crossing,n:photos.length,arrival:photos.at(-1)};
}
runPlaytest(main,opts).catch(e=>{console.error(e);process.exitCode=1;});
