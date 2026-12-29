// 比较同一天的真实地表与同材质样板。外景照片独立输出，样板从不加入游戏关卡。
// node scripts/test-palette-tour.cjs out home,farm,forest,... [day,rain,dawn,dusk,night] [spring] [912x651]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs'),fs=require('fs'),path=require('path');
const [root,group='home,farm,forest,brook,metro',lights='day,rain,dawn,dusk,night',season='spring',resolution='912x651']=process.argv.slice(2);
const [width,height]=resolution.split('x').map(Number),states=lights.split(',');
const result={season,states,width,height,frames:[],errors:[]};
const save=()=>fs.writeFileSync(path.join(root,'colors.json'),JSON.stringify(result,null,2));
fs.mkdirSync(root,{recursive:true});
require('node:os').setPriority(10);
const script={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},async setup(page){
  page.setDefaultTimeout(175000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=97733;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  });
  page.on('console',m=>{if(m.type()==='error')console.error('浏览器',m.text().slice(0,159));});
  if(process.env.DESKTOPIA_TONE_BEFORE)await page.route(/\/js\/[\w\-]+\.js(?:\?.*)?$/,async r=>{
    const file=path.join(process.env.DESKTOPIA_TONE_BEFORE,path.basename(new URL(r.request().url()).pathname));
    if(!fs.existsSync(file))return r.continue();
    return r.fulfill({path:file,contentType:'application/javascript; charset=utf-8'});
  });
}};
async function main(page){
 const base=await page.evaluate(async({season,pages})=>{
   const P=window.PP,I=P.isle,F=P.FORT,S=P.G.save.settings,G=P.g3,T=I.fpDebug;
   if(!G.init()||!await G.fullWorld())throw Error('WebGL2');
   const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
   const gpu=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
   if(!gpu||/swiftshader|software|llvmpipe/i.test(gpu))throw Error('需要实际 GPU '+gpu);
   await Promise.all([P.AIRWAYS.warm('home'),P.HORIZON.prepare(null).ready]);
   const stage=document.createElement('canvas'),g=stage.getContext('2d'),screen=document.createElement('canvas');
   const ink=screen.getContext('2d',{willReadFrequently:true});
   const t=P.env.get(),month=({spring:3,summer:6,autumn:9,winter:0})[season];
   Object.assign(S,{fpKeysHide:true,fpFull:true,fpMouse:false,fpHands:true,fpQ:'fine',fpFov:75,
    islePix:false,isleBg:true,seasonFix:season,fpDist:0,worldHigh:false,fpAdaptive:false});
   P.G.save.flags.journalWelcome=1;
   P.season=()=>season;
   const sim={...t,season,realSeason:season,fix:season,holiday:null};
   const sun=P.env.phaseOf(new Date(2026,month,18,12));
   const at=name=>{
     const hour=({day:12.45,rain:12.45,overcast:12.45,fog:10.3,storm:12.45,snow:12.45,
        dawn:sun.rise+.35,dusk:sun.set-.416,night:23.11,blue:sun.set+.518})[name];
     const kind=({overcast:'cloudy',rain:'rain',fog:'fog',storm:'storm',snow:'snow'})[name]||'clear';
     const weather={kind,temp:14,wind:kind==='storm'?4:.48,source:'sim'};
     const date=new Date(2026,month,18,0,Math.round(60*hour));
     const time=P.env.phaseOf(date);
     Object.assign(sim,{time,weather,date,fx:P.env.fx(weather)});
     S.weather=kind;P.env.get=()=>sim;
   };
   at('day');if(!P.JOURNEY.enter(true))throw Error('世界未装入');
   const f=I.fpState();
   stage.width=P.G.W;stage.height=P.G.H;
   const stats=()=>{
     const {width:w,height:h}=screen,q=ink.getImageData(0,0,w,h).data;
     let r=0,g=0,b=0,sum=0,sum2=0,n=0,hi=0,lo=0,m=0,d=0,chr=0,bias=0,deep=0;
     for(let i=0;i<q.length;i+=28){
       const R=q[i],G=q[i+1],B=q[i+2],l=.213*R+.715*G+.072*B;
       if(q[i+3]<150)continue;
       r+=R;g+=G;b+=B;sum+=l;sum2+=l*l;n++;
       const c=Math.max(R,G,B)-Math.min(R,G,B);chr+=c;
       if(l>247)hi++;
       if(l<12)lo++;
       if(l<74){deep++;bias+=R-B;}
       if(l>93&&l<232&&c<34){m++;d+=R-B;}
     }
     return {rgb:[r/n,g/n,b/n],low:lo/n,high:hi/n,mean:sum/n,contrast:Math.sqrt(sum2/n-(sum/n)**2),
         range:chr/n,neutral:m?d/m:null,dark:deep?bias/deep:null,neutralArea:m/n};
   };
   const plate=new G.Mesh();
   for(let i=0;i<3;i++){
     const k=['#868686','#d9d9d9','#bb8a5d'][i],u=18+i*4;
     // 正对南边的垂直样板，颜色从中点取样。
     plate.quad([u,24,-6],[u,24,6],[u+4,24,6],[u+4,24,-6],k,G.MAT.flat);
   }
   const mesh=G.upload(plate);
   function card(o){
     const tile=G.draw([mesh],Object.assign({},o,{fp:{eye:[24,32,0],yaw:-Math.PI/2,pitch:0,fov:1.015,third:0},
       horizon:null,msaa:false,w:206,h:103,k:1,ox:0,oy:0,mode:0,vox:false,fullMesh:false,
       outside:true,cel:false,cut:null,contactShadows:false,immersed:false,bulbs:[],rlights:[],lights:[],mirror:false}));
     screen.width=206;screen.height=103;ink.drawImage(tile,0,0,206,103);
     return [56,103,150].map(x=>Array.from(ink.getImageData(x,51,1,1).data).slice(0,3));
   }
   window.tonePosition=async key=>{
     const id=key==='home'?null:key;
     at('day');await P.HORIZON.prepare(id).ready;
     if((I.dest()||null)!==id)I.travel(id);
     T.nav();
     if((I.dest()||null)!==id)throw Error('地点 '+id);
     const site=id?P.DEST.spawn(id):null,last={...f.q},yaw=site?site.yaw:-Math.PI/2;
     const views=id?[['gate',last.u,last.v,yaw,-.104],['side',last.u,last.v,yaw+.983,-.231]]:
         [['gate',24.15,54.294,-1.531,-.256],['east',25.213,49.773,-.977,-.593],
          ['hall',24.026,44.14,-1.571,-.183],['green',24.72,48.971,-2.657,-.445],
          ['court',31.534,49.451,-1.74,.078],['turn',23.833,48.281,2.61,-.349]];
     if(!id&&pages)views.push(
       ['ivy',24.07,53.4,-1.55,.096],['eaves',24.06,53.4,-1.535,.344],
       ['bay',28.62,51.977,-2.25,.296],['lightwell',19.613,51.963,-1.028,.251],
       ['rose',17.011,48.52,-.834,.184],['roofs',34.56,48.108,-2.736,.28],
       ['terrace',16.033,47.859,1.9,.084]);
     window.tonePhoto=async name=>{
       at(name);
       const pics=[],o=T.lightOpts(id);
       const chart=card(o);
       for(const [place,cx,cy,angle,tilt]of views){
         let q,u,v;const level=id?last.z:F.Z[1];
         for(let d=0;!q&&d<2.61;d+=.105)for(let i=0;!q&&i<18;i++){
           u=cx+d*Math.cos(i*Math.PI/9);v=cy+d*Math.sin(i*Math.PI/9);
           const spot=T.surf(u,v,level+.62);
           if(Number.isFinite(spot.z)&&Math.abs(spot.z-level)<=.61&&!T.blocked(u,v,spot.z))q=spot;
         }
         if(!q)throw Error('不可站立 '+[key,place,u,v]);
         f.keys.clear();
         Object.assign(f.q,{u,v,z:q.z,lv:1});
         Object.assign(f,{yaw:angle,pitch:tilt,camD:0,auto:null,glide:false,vz:0,air:false,
          aimT:-Infinity,fade:0,swim:false,under:false,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now()});
         g.clearRect(0,0,stage.width,stage.height);I.renderBack(g);I.renderFront(g);
         const err=gl.getError();if(err||gl.isContextLost()||f._herr||f._err)throw Error([err,f._herr,f._err]);
         const s=I.rect();screen.width=s.vw;screen.height=s.vh;
         ink.drawImage(G.canvas(),0,0,screen.width,screen.height);
         pics.push({place,key,name,angle,tilt,xyz:{...f.q},stats:stats(),img:screen.toDataURL('image/jpeg',.957).split(',')[1]});
       }
       const {sky,gnd,sun,sunCol,skyTop,skyBot,day,lit,rain,flakes,cave}=o;
       return {pics,lighting:{key,name,chart,sky,gnd,sun,sunCol,skyTop,skyBot,day,lit,rain,flakes,cave,time:sim.time}};
     };
   };
   return {gpu,spots:P.AIRWAYS.all.map(s=>s.key)};
 },{season,pages:process.argv.includes('--pages')});
 result.gpu=base.gpu;
 result.tables=[];
 for(const key of group==='all'?base.spots:group.split(',')){
   await page.evaluate(key=>tonePosition(key),key);
   for(const name of states){
     const data=await page.evaluate(n=>tonePhoto(n),name);
     const board=data.lighting.chart;
     for(const {img,...record}of data.pics){
       fs.writeFileSync(path.join(root,[key,name,record.place].join('-')+'.jpg'),Buffer.from(img,'base64'));
       result.frames.push(record);
       const s=record.stats;if(!s||s.mean<14||s.contrast<7||s.high>.4||s.low>.37)result.errors.push([key,name,record.place,s]);
     }
     result.tables.push(data.lighting);save();
     if(board.flat().every(n=>!n))throw Error('空样板');
   }
   console.log(key,states.length,result.frames.length);
 }
 return {gpu:base.gpu,frames:result.frames.length,errors:result.errors.length};
}
runPlaytest(main,script).then(()=>{if(result.errors.length)process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
