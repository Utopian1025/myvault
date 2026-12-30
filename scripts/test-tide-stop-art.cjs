// DESKTOPIA_GPU=1 node scripts/test-tide-stop-art.cjs <目录> [home,brook,...] [--winter] [--evening] [--deck|--proof|--wait] [--approach | --shaft] [--fine]
// 用正式 WebGL 着色器检查各站的站房模型、柜台、等车处、楼外和轿厢。没有列车和群岛，不作为实乘验收。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,list='home,brook,metro,beach,sea,lake']=process.argv.slice(2);
// PowerShell 通过参数转发时会把未加引号的逗号名单拼成空格串。先在编译前核对。
const ids=list.trim().split(/[,\s]+/);
if(!ids.every(id=>/^(home|brook|metro|beach|sea|lake)$/.test(id)))throw Error('不存在的潮汐线站名 '+list);
const options={cold:process.argv.includes('--winter'),night:process.argv.includes('--evening'),waiting:process.argv.includes('--wait'),
  quick:process.argv.includes('--deck'),proof:process.argv.includes('--proof'),approach:process.argv.includes('--approach'),shaft:process.argv.includes('--shaft'),
  fine:process.argv.includes('--fine'),tiny:process.argv.includes('--tiny'),native:process.env.DESKTOPIA_GPU==='1'};
if(!folder||!options.native&&!process.argv.includes('--software'))throw Error('需要临时目录和硬件渲染');
fs.mkdirSync(folder,{recursive:true});
runPlaytest(async page=>{
  await page.exposeFunction('keepStop',(tag,data)=>{
    if(!/^[a-z0-9-]+$/i.test(tag))throw Error(tag);
    fs.writeFileSync(path.join(folder,tag+'.jpg'),Buffer.from(data,'base64'));
  });
  const report=await page.evaluate(async({ids,o})=>{
    const P=window.PP,G=P.g3,T=P.TIDEWAY,S=P.TIDESTOP;
    if(!G.init()||!S)throw Error('车站模型未加载');
    if(o.fine&&!await G.fullWorld())throw Error('桥面材质尚未就绪');
    const gl=G.canvas().getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    if(o.native&&(!driver||/swiftshader|llvmpipe/i.test(driver)))throw Error('非硬件渲染 '+driver);
    const w=o.proof?578:o.tiny?704:1196,h=o.proof?344:o.tiny?416:722,cv=document.createElement('canvas');
    cv.width=w;cv.height=h;
    const ctx=cv.getContext('2d'),bg=ctx.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,o.night?'#374761':'#86b7cf');
    bg.addColorStop(.63,o.night?'#d29368':'#f9ecd0');
    bg.addColorStop(1,o.night?'#372e46':'#91b9c0');
    const shots=[],water=new G.Mesh();
    water.quad([-56,-56,-.18],[56,-56,-.18],[56,56,-.18],[-56,56,-.18],'#51868b',G.MAT.lake);
    water.quad([-56,-56,-2],[56,-56,-2],[56,56,-2],[-56,56,-2],'#3b7170',G.MAT.flat);
    const sea=G.upload(water);
    for(const id of ids){
      const ref=T.stops.find(s=>s.key===id);
      const {side,height:H}=ref,config={side,height:H,season:o.cold?'winter':'summer',snow:o.cold};
      const station=G.upload(S.mesh(id,config)),far=G.upload(S.mesh(id,{...config,lod:1}));
      const dial=id==='metro'?G.upload(S.hands(side,o.night?20*60+22:10*60+9)):null;
      const bridge=P.TIDE_BRIDGE&&G.upload(P.TIDE_BRIDGE.make(ref,{snow:config.snow}));
      const span=P.TIDE_BRIDGE&&G.upload(P.TIDE_BRIDGE.make(ref,{snow:config.snow,lod:true}));
      const job=(z,bottomOpen,topOpen)=>ref.flat?null:G.upload(S.cage(id,{...config,z,bottomOpen,topOpen}));
      const bottom=job(2.85,1,0),top=job(H,0,1),mid=job((H+2.85)/2,0,0);
      const cameras=[
        ['floor',[-1.477,5.416,7.841],[-1.077,6.818,2.85],1.19],
        ['entry',[.65,-5.26,9.131],[0,9.6,9.219],1.118],
        ['facade',[-14.377,-11.337,13.407],[-1.1,7.86,9.682],.92],
        ['ticket',[1.858,4.566,7.574],[-5.782,8.447,7.347],1.179],
        ['freight',[-1.132,4.813,7.968],[6.493,8.271,5.737],1.137],
        ['seat',[-4.917,5.518,7.884],[-5.217,8.846,7.479],1.364],
        ['sign',[-4.631,6.372,7.911],[-4.621,9.11,9.599],1.093],
        ['right',[7.981,5.097,7.687],[7.146,8.53,6.461],1.377],
        ['goods',[8.608,6.281,7.654],[8.411,8.566,6.976],1.323],
        ['landing',[.24,5.513,7.837],[0,10.87,6.989],1.259],
        ['coast',[-15.282,-15.44,51.472],[0,9.233,18.662],.935,'mid'],
        ['tower',[19.7,-13.71,H*.65+13.07],[0,10.081,H*.55+7],1.26,'mid'],
        ['cabin',[.5,12.191,(H+2.85)/2+4.664],[-.37,9.91,(H+2.85)/2+4.507],1.476,'mid'],
        ['outlet',[-.473,17.833,H+5.068],[0,11.133,H+4.239],1.22,'top'],
        ['roof',[-6.561,2.378,24.442],[-4.872,8.874,13.473],1.158],
        ['far',[-27.315,-31.449,46.98],[0,8.7,18.544],1.041,'far']
      ];
      if(o.shaft){
        // 用实际轿笼地板、桥板和行人眼高。镜头正对海平面时，侧柱原本会形成不自然的黑色十字。
        if(ref.flat)throw Error('平层站无升降井 '+id);
        const z=T.FLOOR+5.08,h=(H+T.FLOOR)/2+5.08;
        cameras.splice(0,cameras.length,
          ['sill',[0,T.LIFT,z],[0,14.24,z-.249],1.325],
          ['corner',[.22,T.LIFT-.216,z],[2.058,13.495,z+.179],1.168],
          ['up',[-.38,T.LIFT+.081,z],[1.9,9.997,z+6.232],1.287],
          ['shaft',[0,T.LIFT,h],[0,14.24,h-.249],1.325,'mid'],
          ['height',[.09,T.LIFT,h],[2.063,13.484,h+.284],1.168,'mid'],
          ['arrive',[.04,T.LIFT,H+5.08],[1.92,13.484,H+5.46],1.197,'top'],
          ['front',[1.968,6.491,7.934],[2.056,9.996,8.797],1.161],
          ...cameras.filter(c=>['entry','ticket','tower','outlet','far'].includes(c[0])));
      }
      if(o.approach){
        // 入口迎面、两种高度的车牌、风旗、背光和反向近看。按弯桥实际正切取镜。
        const start=id==='home'?.48:0,space=(ref.length-start)/Math.max(3,Math.ceil((ref.length-start)/2.315));
        const a=start+space,b=a+space,d=Math.sin(.762-T.bridge(ref,b).yaw)<0?-1:1;
        const at=(s,t=0,h=5.277)=>{
          const p=T.point(T.bridge(ref,s),0,t,h),[u,v]=T.local(ref,p.x,p.y);
          return [u,v*side,p.z-ref.z];
        };
        cameras.splice(0,cameras.length,
          ['step',at(.31),at(b+.78,0,5.079),1.287,'top'],
          // 登桥后朝站房自然平视，再低头查看踩旧的板面与栏底。不改变灯光和海面时钟。
          ['walk',at(a+.337,.068),at(ref.length-.3,.073,4.375),1.315,'top'],
          ['deck',at(a+.337,.068),at(a+1.746,-.026,.017),1.247,'top'],
          ['crown',at(start),at(a,0,11.019),1.16,'top'],
          ['bronze',at(a-.835,-d*.218),at(b,-d*1.819,4.92),.931,'top'],
          ['wick',at(a-.914,d*.593),at(a,d*2.054,6.739),.963,'top'],
          ['ribbon',at(a+.306,d*.148),at(b,d*1.679,7.126),.891,'top'],
          ['return',at(Math.min(ref.length,b+3.717),.242),at(b-.718,0,5.041),1.217,'top'],
          ['porch',at(ref.length-1.571),[0,10.371,H+4.586],1.288,'top'],
          ['train',[0,10.892,8.163],[0,4.5,6.572],1.197],
          ['shield',[-1.115,8.268,8.171],[-2.617,6.623,7.334],.884]);
      }
      for(const [name,A,B,fov,type] of cameras){
        if(o.waiting&&!o.approach&&!['floor','entry','sign','seat'].includes(name))continue;
        if(o.quick&&!['floor','facade','entry','seat','right','tower'].includes(name))continue;
        if(o.proof&&!['floor','entry','seat','right','roof'].includes(name))continue;
        if(ref.flat&&name==='cabin')A[2]=B[2]=H+5.34;
        const scene=(o.waiting?[sea,far,type==='top'?top:bottom]:type==='far'?[sea,far]:[sea,station,type==='mid'?mid:type==='top'?top:bottom]).filter(Boolean);
        if(dial&&type!=='far'&&!o.waiting)scene.push(dial);
        if(bridge)scene.push(type==='far'||o.waiting?span:bridge);
        const eye=[A[0],A[1]*side,A[2]],yaw=Math.atan2((B[1]-A[1])*side,B[0]-A[0]);
        const pitch=Math.atan2(B[2]-A[2],T.K*Math.hypot(B[0]-A[0],B[1]-A[1]));
        const fp={eye,yaw,pitch,fov};
        const opts={w,h,k:1,ox:0,oy:0,camC:[0,0],center:[0,9,Math.min(H/2,11.57)],radius:32,fp,shadow:true,msaa:true,
          sun:o.night?[-.869,-.329,.274]:[.453,-.55,.791],sunCol:o.night?[.911,.527,.264]:[.822,.744,.656],
          sky:o.night?[.44,.486,.596]:[.69,.731,.786],gnd:[.49,.467,.414],day:o.night?.31:1,time:5.917,vox:false};
        const view=G.draw(scene,opts);
        ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.drawImage(view,0,0,w,h);
        const tag=id+'-'+name;
        const code=G.draw(scene,{...opts,pickAt:[w*.5,h*.5]});
        if(gl.getError()||gl.isContextLost())throw Error('着色器异常 '+tag);
        // 两侧没有封墙，准星穿过空井和窗洞时会落到天空。透明为 -1，海面为 0。
        if(![-1,0,8131,8132].includes(code))throw Error('意外的交互编号 '+tag+' '+code);
        shots.push({tag,code});
        await window.keepStop(tag,cv.toDataURL('image/jpeg',.964).split(',')[1]);
      }
      const picked=new Set(shots.filter(x=>x.tag.startsWith(id+'-')).map(x=>x.code));
      if(!picked.has(8131)&&!picked.has(8132))throw Error('站台和塔楼均未拾取 '+id);
      for(const x of [station,dial,far,bottom,top,mid,bridge,span])if(x)G.release(x);
    }
    // 进站、湾口与终端从列车方向和斜向各检查一次。先看轮廓，再看颜色和灯口。
    if(!o.shaft&&!o.proof&&(!o.waiting||o.approach)&&P.TIDEMARKS)for(const kind of ['entry','sound','end'])for(const side of [1,-1]){
      const marker=G.upload(P.TIDEMARKS.mesh(kind,side,o.waiting?1:0));
      const eye=side>0?[-5.58,-.91,6.617]:[-3.379,4.529,5.873];
      const yaw=Math.atan2(-eye[1],-eye[0]);
      const pitch=Math.atan2((kind==='end'?2.61:4.58)-eye[2],T.K*Math.hypot(eye[0],eye[1]));
      const opts={w,h,k:1,ox:0,oy:0,camC:[0,0],center:[0,0,4],radius:8,fp:{eye,yaw,pitch,fov:.951},
        shadow:true,msaa:true,sun:[-.71,.328,.611],sunCol:[.866,.723,.578],
        sky:[.69,.731,.786],gnd:[.49,.467,.414],day:o.night?.311:1,time:5.917,vox:false};
      const view=G.draw([sea,marker],opts),tag=kind+(side>0?'-ahead':'-cross');
      ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.drawImage(view,0,0,w,h);
      if(gl.getError()||gl.isContextLost())throw Error('航标着色异常 '+tag);
      await window.keepStop(tag,cv.toDataURL('image/jpeg',.966).split(',')[1]);
      shots.push({tag});
      G.release(marker);
    }
    G.release(sea);
    return {driver,shots};
  },{ids,o:options});
  fs.writeFileSync(path.join(folder,'stations.json'),JSON.stringify(report,null,2));
  return {driver:report.driver,shots:report.shots.length};
},{nativeGPU:options.native,viewport:{width:1196,height:724},setup:page=>page.addInitScript(()=>{
  window.requestAnimationFrame=()=>0;
})}).catch(e=>{console.error(e);process.exitCode=1;});
