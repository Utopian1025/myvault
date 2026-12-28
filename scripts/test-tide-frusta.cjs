// 比较装在动坐标下的网格按视锥裁剪前后，复用同一时刻的光照、车身、地形与眼睛。
// node scripts/test-tide-frusta.cjs <证据> [home,beach] [616x406] [--msaa]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,names='home,brook,metro,beach,sea,lake',size='616x406']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
const result={size,msaa:process.argv.includes('--msaa'),names,cases:[]};
fs.mkdirSync(out,{recursive:true});
const write=()=>fs.writeFileSync(path.join(out,'rays.json'),JSON.stringify(result,null,2));
async function capture(page){
  result.driver=await page.evaluate(async({width,height,msaa})=>{
    const P=PP,G=P.g3,I=P.isle,D=I.fpDebug,T=P.TIDEWAY,R=P.TIDE_RIDE,M=P.TIDE_TRACK;
    const settings=P.G.save.settings;
    P.G.save.flags.journalWelcome=1;
    Object.assign(settings,{fpHands:true,fpKeysHide:true,fpFull:true,fpMouse:false,fpDist:7,fpAdaptive:false,fpQ:'fine',weather:'sun'});
    if(!G.init()||!await G.fullWorld())throw Error('着色器未编好');
    await P.AIRWAYS.warm('home');
    P.JOURNEY.enter(true);
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const native=G.draw,cv=document.createElement('canvas'),ctx=cv.getContext('2d',{willReadFrequently:true});
    cv.width=width;cv.height=height;
    const data=canvas=>{
      ctx.clearRect(0,0,width,height);ctx.drawImage(canvas,0,canvas.height-height,width,height,0,0,width,height);
      return ctx.getImageData(0,0,width,height).data;
    };
    function count(list){
      let n=0;
      for(const s of list)if(s?.site){
        const r=s.site?.ranges;
        if(!r)n+=s.count;else for(let j=0;j<r.length;j+=2)n+=r[j+1]-r[j];
      }
      return n/3;
    }
    function diff(a,b){
      let changed=0,peak=0,lit=0;
      for(let i=0;i<a.length;i+=4){
        const v=Math.max(...[0,1,2,3].map(k=>Math.abs(a[i+k]-b[i+k])));
        if(v>2)changed++;
        peak=Math.max(peak,v);lit+=a[i]+a[i+1]+a[i+2];
      }
      return {changed,peak,light:lit/(width*height*3)};
    }
    window.usable=async key=>{
      const st=T.stop(key);
      if(I.dest()!==st.id)I.travel(st.id);
      D.rebuild();
      await P.HORIZON.prepare(st.id).ready;
      const start=performance.now();
      M.prepare(st);
      while(!M.ready(st)&&performance.now()-start<11000)await new Promise(r=>setTimeout(r,30));
      if(!M.ready(st))throw Error('完整网格未就绪');
      const f=R.start(st),cases=[];
      const seek=(test)=>{
        for(let j=0;j<3600&&!test();j++)R.step(f,1/30);
        if(!test())throw Error('未到期望站位');
      };
      const snap=(part,lens=null)=>{
        G.draw=(list,o)=>{
          const raw=list.map(s=>s?.site?Object.assign(Object.create(s),{bounds:null,site:{...s.site,ranges:null}}):s);
          const a=data(native(raw,o));
          const real=native(list,o),b=data(real),e=gl.getError(),v=diff(a,b);
          const row={key,part,total:count(raw),visible:count(list),cuts:list.filter(s=>s?.site?.ranges?.length===0).length,e,...v};
          if(v.changed>0){
            const c=data(native(raw,o));
            row.base=diff(a,c);
            if(diff(c,b).changed===0)row.changed=0;
          }
          cases.push(row);
          return real;
        };
        D.tideTrip.render(f,{vw:width,vh:height},1/30,{scale:1,msaa,view:lens});
      };
      try{
        f.view='eyes';snap('bridge');
        seek(()=>f.y<=T.LIFT+.62);snap('lift');
        seek(()=>R.station(f)==='platform');snap('platform');
        seek(()=>f.sit===1);snap('seated');
        f.lookYaw=1.136;snap('inside');
        f.lookYaw=-1.381;snap('back');f.lookYaw=0;
        seek(()=>f.moving&&f.timer>4);snap('window');
        f.view='chase';snap('outside');
        f.view='high';snap('overview');
        seek(()=>f.moving&&f.timer>f.leg.run.duration*.64);
        f.view='eyes';snap('turn');
        f.view='chase';f.chase=1.978;snap('long');
      }finally{G.draw=native;}
      return cases;
    };
    return gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
  },{width,height,msaa:result.msaa});
  for(const id of names.split(',')){
    const a=await page.evaluate(id=>usable(id),id);
    result.cases.push(...a);write();
    console.log(id,a.length,'max change',Math.max(...a.map(q=>q.changed)));
  }
  const sums=k=>result.cases.reduce((t,r)=>t+r[k],0);
  const errors=result.cases.filter(v=>v.e||v.changed||v.light<6||v.visible>v.total);
  assert.equal(errors.length,0,JSON.stringify(errors.slice(0,4)));
  const reduction=1-sums('visible')/sums('total');
  assert(reduction>.125);
  return {frames:result.cases.length,reduction,cuts:sums('cuts'),peak:Math.max(...result.cases.map(r=>r.peak))};
}
runPlaytest(capture,{viewport:{width,height},setup:p=>p.addInitScript(()=>window.requestAnimationFrame=()=>0)}).catch(e=>{result.error=e.stack;write();console.error(e);process.exitCode=1;});
