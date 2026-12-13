// 游戏自己的 requestAnimationFrame 和帧节奏。不给 GPU 插入同步读回，不靠计时器挤帧。
// 调用例：node scripts/test-live.cjs 960 90 dock,hall,dive,forest [1]。最后可传精细分辨率倍率作对照。
const {runPlaytest}=require('./playtest-browser.cjs');
const width=Number(process.argv[2])||960,frames=Number(process.argv[3])||90;
const scenes=(process.argv[4]||'dock,hall,dive,forest').split(',');
const scale=Number(process.argv[5])||0;
const options={viewport:{width,height:Math.round(width*.603)+44},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      let seed=175433;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    });
  }
};
async function live(page){
  const driver=await page.evaluate(scale=>{
    const env=PP.env.get();
    PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    PP.season=()=>'summer';
    const I=PP.isle,S=PP.G.save.settings;
    Object.assign(S,{fpFull:true,fpQ:'fine',fpMouse:false,fpDist:0,fpHands:true,fpKeysHide:true,islePix:false,fpMap:true});
    PP.setView('isle');I.sync();I.fpStart();
    if(!PP.g3.init())throw Error('无法启动 WebGL2');
    const gl=PP.g3.canvas().getContext('webgl2');
    if(scale){
      const draw=PP.g3.draw;
      PP.g3.draw=(m,o)=>{
        if(o.fp){
          const rect=I.rect(),ratio=rect.vw*scale/o.w;
          if(o.pickAt)o.pickAt=o.pickAt.map(n=>n*ratio);
          o.w=Math.ceil(rect.vw*scale);o.h=Math.ceil(rect.vh*scale);
        }
        return draw(m,o);
      };
    }
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  },scale);
  console.log('PLAYTEST '+driver);
  const data={width,driver,frames,scale,scenes:{}};
  for(const key of scenes){
    const [name,...flags]=key.split('_');
    data.scenes[key]=await page.evaluate(async({name,frames,flags})=>{
      const I=PP.isle, f=I.fpState(),g=PP.g3;
      const gl=g.canvas().getContext('webgl2'), start=performance.now();
      const dest=PP.DEST.LIST.includes(name)?name:null;
      if(I.dest()!==dest)I.travel(dest);
      const pos=({
        dock:[24.6,50.42,.25,-1.594,-.12],
        walk:[24.1,49.6,.25,-Math.PI/2,-.13],
        hall:[24.16,44,.25,-1.57,-.18],
        dive:[25,5,-10,1.16,-.41]
      })[name];
      if(pos)Object.assign(f.q,{u:pos[0],v:pos[1],z:pos[2],lv:1});
      const yaw=pos?pos[3]:-Math.PI/2;
      const wet=name==='dive';
      Object.assign(f,{yaw,pitch:pos?pos[4]:-.12,_cam:null,camZ:null,eyeH:null,last:performance.now(),under:wet,swim:wet,air:false,vz:0,auto:null,overUI:true});
      const draw=I.renderBack;
      // 诊断开关只安装在本次隔离页面、当前机位，回合结束立即还原。正常试玩路径不动。
      const render=g.draw,resolveColor=PP.ContactShadows?.waterColor,s=PP.G.save.settings;
      if(flags.length) {
        s.fpHands=!flags.includes('hands');s.fpMap=!flags.includes('map');
        if(flags.includes('color'))PP.ContactShadows.waterColor=()=>false;
        g.draw=(scenes,o)=>{
          if(o.fp){
            if(flags.includes('ao'))o.contactShadows=false;
            if(flags.includes('sky'))o.horizon=null;
            if(flags.includes('aa'))o.msaa=false;
            if(flags.includes('fish'))scenes=scenes.map(sc=>sc?.school?{...sc,school:null}:sc);
          }
          return render(scenes,o);
        };
      }
      function restore(){
        I.renderBack=draw;g.draw=render;
        if(flags.length){s.fpHands=true;s.fpMap=true;PP.ContactShadows.waterColor=resolveColor;}
      }
      return new Promise((resolve,reject)=>{
        let i=-24,first=null,last=null,firstDraw=null;
        const dt=[],cpu=[],positions=[];
        const timeout=setTimeout(()=>{restore();reject(Error('游戏渲染超时 '+name));},90000);
        I.renderBack=function(ctx){
          try{
            const t=performance.now();
            // 同一运动轨迹，轻微左右转头。潜水时保持深度，不让角色自动浮到水面。
            f.yaw=yaw+(name==='walk'?.018:.29)*Math.sin(i*.078);
            if(name==='walk'){
              f.keys.delete('f');f.keys.delete('b');
              if(i>=0)f.keys.add(i%48<24?'f':'b');
            }
            if(wet){f.q.z=pos[2];f.vz=0;}
            draw.call(this,ctx);
            const dur=performance.now()-t;
            if(!firstDraw)firstDraw=performance.now()-start;
            if(f._herr)throw Error(f._herr);
            if(i===0){first=last=t;positions.push({...f.q});}
            if(i>0){dt.push(t-last);cpu.push(dur);last=t;}
            if(++i>frames){
              clearTimeout(timeout);restore();f.keys.clear();
              if(gl.isContextLost()||gl.getError())throw Error('GPU 状态异常');
              positions.push({...f.q});
              dt.sort((a,b)=>a-b);cpu.sort((a,b)=>a-b);
              const r=n=>Math.round(n*100)/100;
              const pct=(a,v)=>r(a[Math.floor((a.length-1)*v)]);
              resolve({fps:r(frames*1000/(last-first)),p50:pct(dt,.5),p95:pct(dt,.95),p99:pct(dt,.99),
                worst:pct(dt,1),over50:dt.filter(n=>n>50.5).length,over100:dt.filter(n=>n>100).length,
                cpu50:pct(cpu,.5),cpu95:pct(cpu,.95),loadedMs:r(firstDraw),
                buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],positions});
            }
          }catch(e){clearTimeout(timeout);restore();reject(e);}
        };
      });
    },{name,frames,flags});
    console.log('PLAYTEST '+key+' '+JSON.stringify(data.scenes[key]));
  }
  return data;
}
runPlaytest(live,options).catch(e=>{console.error(e);process.exitCode=1;});
