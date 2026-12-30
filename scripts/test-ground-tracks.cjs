// node scripts/test-ground-tracks.cjs <evidence> [snow,beach,...]
// 从传送落点按键。再用完全相同的网格、光照和视角做一次无足迹渲染对照。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/trail-test');
fs.mkdirSync(out,{recursive:true});
const ids=(process.argv[3]||'snow,desert,beach,antarctic,sea,forest').split(',');
runPlaytest(async page=>{
  const result=[];
  const driver=await page.evaluate(async full=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,env=P.env.get();
    if(!P.g3.init()||!P.TRACKS)throw Error('未载入足迹或 WebGL2');
    if(full&&!await P.g3.fullWorld())throw Error('未获得完整地面材质');
    P.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    P.season=()=>'summer';
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,fpMap:true,fpQ:'fine',islePix:false});
    P.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),c=document.createElement('canvas');
    c.width=P.G.W;c.height=P.G.H;
    const ctx=c.getContext('2d'),gl=P.g3.canvas().getContext('webgl2');
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    if(/swiftshader|basic render|warp|software/i.test(driver))throw Error(driver);
    const draw=P.g3.draw;
    P.g3.draw=function(s,o){
      if(o.fp&&!o.mode&&!o.pickAt)window.testFrame={s,o};
      return draw.call(this,s,o);
    };
    window.play={P,I,D,f,c,ctx,gl,draw};
    return driver;
  },process.argv.includes('--full'));
  for(const id of ids){
    const start=await page.evaluate(async id=>{
      const {P,I,D,f}=play;
      await P.HORIZON.prepare(id).ready;I.travel(id);D.rebuild();
      if(f.tracks?.marks.length)throw Error(id+' 携带上一张地图足迹');
      f.keys.clear();f.mx=f.my=null;f.freeMouse=false;
      for(let k=0;k<7;k++)D.tick(1/30);
      return {...f.q,yaw:f.yaw};
    },id);
    await page.keyboard.down('w');
    await page.evaluate(()=>{
      for(let j=0;j<26;j++)play.D.tick(1/30);
    });
    await page.keyboard.up('w');
    const row=await page.evaluate(async ({id,start})=>{
      const {P,I,D,f,c,ctx,gl,draw}=play;
      f.keys.clear();
      const distance=Math.hypot(f.q.u-start.u,f.q.v-start.v);
      if(distance<1.21||f.swim||D.blocked(f.q.u,f.q.v,f.q.z))throw Error(id+' 未正常行走 '+distance);
      const yaw=Math.atan2(start.v-f.q.v,start.u-f.q.u);
      Object.assign(f,{last:performance.now(),yaw,pitch:-.92,camZ:null,eyeH:null,_cam:null,fade:0,aimT:Infinity,roomPop:null});
      ctx.clearRect(0,0,c.width,c.height);I.renderBack(ctx);I.renderFront(ctx);
      await window.takePrint(id+'-walk',c.toDataURL().split(',')[1]);
      const {s,o}=window.testFrame;
      const n=o.trackView?.count||0;
      if(id==='forest'?n>0:!n)throw Error('轨迹数量异常 '+id+' '+n);
      const opts={...o,vm:null,time:12.4};
      const shot=state=>{
        const v=draw.call(P.g3,s,{...opts,trackView:state});
        const bytes=new Uint8Array(v.width*v.height*4);
        gl.readPixels(0,0,v.width,v.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        if(gl.isContextLost()||gl.getError())throw Error('采样出错');
        return bytes;
      };
      const a=shot(null),b=shot(o.trackView),check=shot(null);
      let changed=0,excess=0,max=0,restored=0;
      for(let p=0;p<a.length;p+=4){
        const diff=Math.max(...[0,1,2].map(k=>Math.abs(a[p+k]-b[p+k])));
        if(diff>=8)changed++;
        if(diff>=151)excess++;
        if(Math.abs(check[p+1]-a[p+1])>=8)restored++;
        max=Math.max(max,diff);
      }
      return {id,n,distance:+distance.toFixed(2),max,changed,restored,excess,total:a.length/4};
    },{id,start});
    result.push(row);console.log('PLAYTEST steps',JSON.stringify(row));
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({driver,result},null,2));
  }
  const fail=result.filter(r=>r.excess>0||r.restored>0||(r.id==='forest'?r.changed!==0:r.changed<42));
  if(fail.length)throw Error('足迹实拍未通过 '+JSON.stringify(fail));
  return {driver,scenes:result.length};
},{viewport:{width:1000,height:706},nativeGPU:true,
  async setup(page){
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    page.on('console',m=>{if(m.text().includes('isle3d'))console.warn(m.text().slice(0,600));});
    await page.exposeFunction('takePrint',(name,data)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data,'base64')));
  }
}).catch(e=>{console.error(e);process.exitCode=1;});
