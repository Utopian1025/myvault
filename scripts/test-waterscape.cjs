// node scripts/test-waterscape.cjs out [all|home,brook,...] [912x609] [day] [top,bank,dive,glance] [summer] [live,clear,flood,after,algae]
// 各相机画同一批地形。锁住太阳、时针、风向和浪相，只改变集水地历史。人为加藻单列为极限试色。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,ids='all',size='912x609',phase='day',parts='top,bank,dive,glance',season='summer',samples='live']=process.argv.slice(2);
const animal='cat';
const [vw,vh]=size.split('x').map(Number);
fs.mkdirSync(folder,{recursive:true});
const report={phase,animal,season,rows:[],failed:[]};
const write=()=>fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));
async function capture(page){
  report.driver=await page.evaluate(async({phase,animal,season,vw,vh,ids})=>{
    const P=PP,I=P.isle,D=I.fpDebug,G=P.g3,T=P.TIDEWAY,R=P.TIDE_RIDE,C=P.TIDE_CAR,A=P.AIRWAYS;
    if(!G.init()||!await G.fullWorld())throw Error('未能启用世界');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const dev=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    const scenes=ids==='all'?T.stops:T.stops.filter(s=>ids.split(',').includes(s.id||'home'));
    await Promise.all([A.warm('home'),...scenes.map(st=>P.HORIZON.prepare(st.id).ready)]);
    Object.assign(P.G.save.settings,{fpHands:true,sound:false,quiet:true,fpFull:true,fpMouse:false,fpKeysHide:true,
      fpQ:'fine',fpAdaptive:false,fpFov:76,fpDist:0,fpSpeed:1,worldHigh:false,islePix:false,weather:phase==='rain'?'rain':'sun',seasonFix:season});
    P.G.save.flags.journalWelcome=1;
    const env=P.env.get(),light=phase==='rain'?'dusk':phase,rain=phase==='rain'?.83:0;
    const hour=({day:12.21,dusk:17.94,night:22.6,dawn:6.32})[light];
    P.env.get=()=>({...env,season,holiday:null,time:{...env.time,phase:light,hour,
      minutes:Math.floor(hour*60),rise:6,set:18.15,season,light:light==='day'?1:light==='night'?.08:.46},
      fx:{cloud:rain*.92,rain,dark:rain*.43,wind:.13+.38*rain,snow:0}});
    P.season=()=>season;
    if(!P.JOURNEY.enter(true))throw Error('进入世界');
    let h;
    const render=P.TIDE_VIEW.image;
    P.TIDE_VIEW.image=(_,hooks)=>{h=hooks;};
    try{D.tideTrip.render({}, {vw,vh},0);}finally{P.TIDE_VIEW.image=render;}
    if(A.shells.size!==A.all.length)throw Error('远岛预热失败');
    const cv=document.createElement('canvas'),g=cv.getContext('2d',{willReadFrequently:true});
    cv.width=vw;cv.height=vh;
    const {sin,cos,PI,atan2,hypot}=Math;
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const basins={
      home:[22.442,5.843,-1.2,-.603,1.96],brook:[22.4,24.31,-.2,-.307,2.621],
      beach:[25.85,5.18,.4,-1.758,5.21],sea:[10.76,10.03,.4,-1.627,5.98],
      metro:[32.243,23.221,0,3.049,6.214],lake:[21.88,20.32,.2,-1.727,4.37],
      desert:[15,18,-.3,1.285,3.276],snow:[32,18,0,1.28,2.871],
      antarctic:[19,8,.3,-.881,6.6],jungle:[21.463,20.81,-.2,.54,2.48]
    };
    const W=P.WATERSHED,init=W.create(1234567,new Date(2026,3,1).getTime()/9e5);
    const pour=(b,days,kind)=>{
      b=structuredClone(b);
      for(let i=0;i<days*96;i++){
        const slot=b.slot+1;
        W.advance(b,slot,{kind,temp:22,wind:kind==='storm'?4:1},season,new Date(slot*9e5).getHours());
      }
      return b;
    };
    const clear=pour(init,8,'clear'),flood=pour(clear,3,'storm'),after=pour(flood,6,'clear');
    const algae=structuredClone(clear);
    for(const [id,s]of Object.entries(algae.sites))s.algae=11.64*W.atlas[id].pond;
    const states={live:init,clear,flood,after,algae};
    const site=P.G.save.econ.metro;
    if(!site)throw Error('未建立镇区水文');
    window.cases=async({id,parts,liquids})=>{
      const s=A.get(id);
      site.watershed=init;
      await P.HORIZON.prepare(s.id).ready;
      if(I.dest()!==s.id)I.travel(s.id);
      D.rebuild();
      const record=h.local(s),lo={...h.light(s.id,1),time:71.13,worldHigh:true};
      if(!record?.gpu)throw Error('地形未就绪 '+id);
      const [x,y,z,a,d]=basins[id]||[24,24,.02,.765,5.1],water=lo.lake?.[3]??z;
      const ca=cos(a),sa=sin(a),rows=[];
      const views={
        shelfLip:[24,2.52,-3.1,.56,-.17,1.04],
        shelfDeep:[22.78,3.62,-7.144,.513,.317,1.15],
        eastShoal:[27.1,5,-9.224,-.511,-.268,1.05],
        channels:[23.27,5.74,-13.78,2.58,.069,1.198],
        basinRoot:[26.24,5.64,-16.48,-.462,.178,1.194],
        fernDell:[23.91,4.55,-12.95,-1.727,.027,1.188],
        southShelf:[24.7,9.62,-12.274,1.248,.073,1.173],
        northArch:[26.3,2.8,-5.1,2.77,-.285,1.178],
        springScar:[22.311,3.228,1.631,-2.684,-0.213,1.028],
        drop:[27.113,4.068,0.88,-0.171,-0.084,1.01],
        loam:[23.411,3.151,0.472,-1.516,-0.269,1.087],
        lichen:[20.695,4.023,0.88,-2.103,-0.104,0.994],
        dryStone:[24.677,9.782,2.459,-1.229,-0.631,1.088],
        frond:[20.811,4.614,0.613,3.312,-0.042,0.919],
        frondStep:[20.813,4.6149,0.614,3.3117,-0.042,0.919],
        frondTurn:[20.811,4.6134,0.612,3.3126,-0.0424,0.919],
        rill:[28.858,5.857,1.541,-1.263,-0.204,1.045],
        sedges:[26.834,5.496,0.724,-1.212,-0.066,1.249],
        pathDown:[24.931,9.547,4.694,-1.992,-0.256,1.117],
        hollow:[23.147,24.559,53.137,0,-1.367,1.247],
        shaft:[22.988,24.862,21.193,0,-1.278,1.38],
        crown:[31.861,24.477,35.56,3.175,-0.83,1.251],
        lowTrail:[30.158,20.546,-10.051,1.01,-0.365,1.218],
        dwelling:[32.646,24.314,-12.552,-0.125,-0.167,1.26],
        dew:[34.086,20.574,-12.818,0.35,-0.078,1.19],
        sill:[38.46,23.513,-12.857,-0.073,-0.156,1.224],
        flora:[38.44,30.633,-12.782,-2.963,-0.186,1.116],
        within:[44.142,24.817,-12.6,3.427,-0.21,1.169],
        lookout:[36.743,26.718,-12.736,3.3,-0.107,1.14],
        well:[30.496,28.748,-13.354,2.974,-0.376,1.141],
        south:[24.259,32.986,-20.45,-0.307,-0.274,1.227],
        hollowUp:[21.161,24.108,-28.033,0.019,1.355,1.31],
        westBright:[13.194,22.633,-28.355,0.186,-0.114,1.213],
        waterway:[25.189,21.273,-31.578,1.653,0.176,1.347],
        abyss:[18.062,26.313,-28.107,-0.285,0.39,1.186],
        ford:[24.598,10.772,5.461,-1.48,-0.253,1.244],
        fishbank:[21.617,10.602,5.397,-1.142,-0.394,1.313],
        eastPool:[31.39,6.702,5.162,-2.961,-0.176,1.29],
        reedPool:[18.398,3.866,5.323,0.224,-0.155,1.209],
        abovePool:[25,3.16,19.294,1.551,-1.508,1.136],
        outpool:[26.872,1.237,1.835,2.292,-0.07,1.286],
        fallPool:[21.923,7.529,1.093,-1.341,-0.116,1.267],
        breath:[23.265,4.712,-1.02,0.387,-0.042,1.251],
        sand:[26.83795,3.74096,-14.9321,5.98991,-0.49025,1.18],
        rootfall:[24.214,6.97,-6.04,-1.604,0.167,1.191],
        fernrock:[23.053,5.413,-4.41,3.538,0.069,1.121],
        lowBank:[23.041,5.678,-1.738,2.725,0.033,1.243],
        valleySong:[-26.68,-29.46,42.3,0.791,-0.287,1.134],
        town:[58,-41,40.193,2.059,-0.249,1.041],
        mistview:[24.4,26,76,-1.55,-1.211,1.164],
        sidehill:[-24,52,20,-0.56,-0.131,1.227],
        northPool:[23.294,-6.106,12.963,1.36,-0.598,1.162],
        tide:[22.12,27.96,6.974,-1.614,-.173,1.196],
        islet:[13.46,24.84,8.058,-1.982,-.262,1.273],
        west:[.83,21.97,3.126,-1.713,-.087,1.283],
        spring:[2.17,11.79,3.751,-1.723,-.141,1.249],
        reeds:[19.6,11.7,2.54,-1.54,-.074,1.169],
        cove:[-.36,17.79,2.001,-2.279,-.076,1.37],
        grove:[10.19,11.54,3.171,-2.018,-.148,1.286],
        deep:[18.979,15.134,-11.56,-2.086,.178,1.281],
        branch:[4.17,17.74,-3.85,-2.346,.153,1.236],
        snag:[18.62,8.114,2.927,-1.75,-.218,1.155],
        snagDive:[17.812,7.152,-1.027,-1.523,.035,1.214],
        snagSouth:[4.987,17.477,2.43,.802,-.126,1.214],
        rush:[11.369,10.571,2.275,-1.574,-.196,1.169],
        snagLow:[-5.198,18.824,1.534,-1.74,-.044,1.245],
        finger:[1.42,13.548,-2.826,-1.621,.061,1.197],
        treetops:[-7.46,48.67,49.92,-.984,-.576,1.321],
        east:[30.467,18.341,7.631,-2.572,-.18,1.24],
        shoulder:[-9.68,21.92,11.84,-.691,-.321,1.283],
        underhill:[1.26,14.17,4.026,-2.363,-.138,1.283],
        inlet:[14.51,22.67,-1.61,.216,-.09,1.31],
        top:[x-d*.211*ca,y-d*.211*sa,water+4.725*d,a,-1.34,1.159],
        bank:[x-d*ca,y-d*sa,water+6.41,a,-.53,1.285],
        dive:[x,y,water-(id==='home'?8.12:id==='brook'?.721:id==='lake'?3.927:1.253),a,-.086,1.287],
        glance:[x,y,water-(id==='home'?3.91:.906),a,.459,1.246],
        bird:[24,1.8,67.15,Math.PI*.5,-.91,1.238],
        open:[x,y,water+4.431,a,-.176,1.396]
      };
      // 封冻湖面只接受冰上观察，不把人工移入冰下当成实际潜水路线。
      if(P.DEST.B[id]?.ice)parts=parts.filter(p=>!['dive','glance'].includes(p));
      for(const part of parts)for(const state of liquids){
        site.watershed=states[state];
        const [u,v,w,yaw,pitch,fov]=views[part],key=id+'-'+part+'-'+state,solid=1;
        const fp={eye:[u,v,w],yaw,pitch,fov,third:3},under=w<water&&(id!=='home'||P.CITY.inSpring(u,v)&&w>P.CITY.FLOOR-1);
        const batch=[record.gpu,record.finish,P.MOORING?.get(s)].filter(Boolean);
        const opts={...lo,fp,arch:under?null:{station:s,shell:0},fullMesh:false,preDepth:true,
          w:vw,h:vh,k:1,ox:0,oy:0,msaa:true,immersed:under,vox:false,mode:0,cel:false,mirror:false,cut:null,
          bulbs:lo.bulbs,rlights:lo.rlights,contactShadows:true};
        const tic=performance.now(),frame=G.draw(batch,opts);
        const draw=performance.now()-tic;
        g.clearRect(0,0,vw,vh);g.drawImage(frame,0,0,vw,vh);
        const im=g.getImageData(0,0,vw,vh),px=im.data;
        let dark=0,empty=0,n=0,sum=0;
        for(let i=0;i<px.length;i+=16){
          const l=px[i]*.236+px[i+1]*.614+px[i+2]*.15;
          sum+=l;n++;if(l<8)dark++;if(px[i+3]<102)empty++;
        }
        // 北泉对面石灰墙的外表正落在半墙厚处。以亚像素移动后的同一段灰墙
        // 观察墙皮与阴影，压缩前测相邻突变。排除破口、抹灰边和窗台。
        let plaster;
        if(id==='home'&&['frond','frondStep','frondTurn'].includes(part)&&vw>=800&&vh>=480&&
            Math.abs(vw/vh-1.507)<.053&&phase==='day'&&season==='summer'){
          const cx=vw*.5,scale=vh/651;
          const at=(x,y)=>{const j=(x+vw*y)*4;return .25*(px[j]+2*px[j+1]+px[j+2]);};
          let tiles=0,streaks=0,energy=0,avg=0;
          for(let y=Math.ceil(88*scale);y<223*scale;y++)for(let x=Math.ceil(cx+126*scale);x<cx+302*scale;x++){
            const l=at(x,y),v=Math.abs(l-(at(x-1,y)+at(x+1,y)+at(x,y-1)+at(x,y+1))*.25);
            avg+=l;energy+=v;tiles++;if(v>8)streaks++;
          }
          plaster={pixels:tiles,mean:avg/tiles,contrast:energy/tiles,streaks,rate:streaks/tiles};
        }
        const err=gl.getError();
        const jpeg=cv.toDataURL('image/jpeg',.94).split(',')[1];
        rows.push({key,jpeg,plaster,fluid:P.WATER_LIGHT?.get(id,season),water,eye:A.toWorld(s,...fp.eye),solid,draw,err,empty:empty/n,dark:dark/n,L:sum/n,calls:batch.length});
      }
      return rows;
    };
    return {dev,ids:Object.keys(basins)};
  },{phase,animal,season,vw,vh,ids});
  for(const id of ids==='all'?report.driver.ids:ids.split(',')){
    const result=await page.evaluate(cfg=>cases(cfg),{id,parts:parts.split(','),liquids:samples.split(',')});
    for(const {jpeg,...r} of result){
      fs.writeFileSync(path.join(folder,r.key+'.jpg'),Buffer.from(jpeg,'base64'));report.rows.push(r);
      if(r.err||r.empty>.025||r.dark>.95||!Number.isFinite(r.L))report.failed.push(r.key);
      if(r.plaster&&(r.plaster.rate>.042||r.plaster.contrast>2.74||r.plaster.mean<34||r.plaster.mean>199))
        report.failed.push({key:r.key,plaster:r.plaster});
    }
    write();console.log(id,result.length,report.failed.length);
  }
  console.log(report.driver,report.rows.length);
  assert.deepEqual(report.failed,[]);
}
runPlaytest(capture,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:vw,height:vh},
  setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
  .catch(e=>{console.error(e);process.exitCode=1;});
