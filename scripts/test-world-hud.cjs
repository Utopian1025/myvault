// node scripts/test-world-hud.cjs <输出> [视窗边长] [DPI 倍率] [metro|castle|sea] [--input]
// 真实画布和 DOM 合照。逐帧校验 HUD 是否只在画幅内、跟住视窗、同曲线淡出且不吞键。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,d='448',dpi='1',site='metro']=process.argv.slice(2);
const size=+d,input=process.argv.includes('--input');
fs.mkdirSync(out,{recursive:true});
const data={size,dpi:+dpi,site,input,frames:[],photos:[],issues:[]};
const write=()=>fs.writeFileSync(path.join(out,'hud.json'),JSON.stringify(data,null,2));
async function run(page){
  const setup=await page.evaluate(async({size,site})=>{
    const P=PP,G=P.G,I=P.isle,W=P.WORLD_WINDOW,S=G.save.settings,stage=document.getElementById('stage');
    Object.assign(S,{islePix:false,fpQ:'fine',fpKeysHide:false,fpMap:true,petBar:true,fpDist:7,fpMouse:false,fpFull:false,
      fpBox:{size,cx:.76,cy:.32},planetBox:{size:Math.max(156,Math.round(size*.63)),cx:.16,cy:.79},reduceMotion:false});
    P.noWarm=true;G.save.flags.journalWelcome=1;
    const env=P.env.get();P.env.get=()=>({...env,time:{...env.time,phase:'day',light:1,hour:13},fx:{}});P.season=()=>'spring';
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('图形未就绪');
    await P.HORIZON.prepare(null).ready;
    if(!P.JOURNEY.enter(false,true))throw Error('无法进入水晶球');
    const notices=[],toast=P.ui.toast,invite=P.onboard.invite;
    let lessons=0;
    P.ui.toast=function(...args){notices.push([String(args[0]),args[1]]);return toast.apply(this,args);};
    P.onboard.invite=function(...args){lessons++;return invite.apply(this,args);};
    const id=site==='castle'?null:site;
    if(id){await P.HORIZON.prepare(id).ready;I.travel(id);}
    if(I.dest()!==id)throw Error('场景没有切换');
    const ctx=stage.getContext('2d'),gl=P.g3.canvas().getContext('webgl2');
    const draw=ctx.drawImage,advance=W.step;
    let clock=performance.now(),layer=null,canvases=new Set();
    const saved=JSON.stringify([S.planetBox,S.fpBox]);
    W.step=(_,L)=>advance(clock,L);
    ctx.drawImage=function(src,...v){
      const a=W.transition();
      if(a&&!a.controls&&a.controlFade>0&&src!==P.g3.canvas()&&v.length===4&&Math.abs(v[2]-a.box.w)<.001){
        const l=src.getContext('2d');
        if(l){
          canvases.add(src);
          const r=l.getImageData(0,0,Math.floor(src.width*.43),Math.floor(src.height*.5)).data;
          let pixels=0;
          for(let i=3;i<r.length;i+=16)if(r[i]>37)pixels++;
          layer={alpha:this.globalAlpha,pixels,mapExpected:P.ATLAS.miniSize(a.world.w,a.world.h)>0,allocation:canvases.size,w:src.width,h:src.height};
        }
      }
      return draw.call(this,src,...v);
    };
    function frame(action){
      if(action==='open')P.JOURNEY.expand();
      if(action==='close')P.JOURNEY.planet();
      if(action==='cancel')P.JOURNEY.fold();
      if(action==='restore'){S.reduceMotion=true;P.JOURNEY.enter(false,true);}
      if(action==='reduce'){S.reduceMotion=true;P.JOURNEY.expand();}
      if(action==='resume'){S.reduceMotion=false;P.JOURNEY.planet();}
      clock+=1000/30;layer=null;
      P.debug.render();
      const a=W.transition(),b=W.bounds(),issues=[],items={};
      if(!a)canvases.clear();
      const isBall=a?.controls??S.planetView;
      const expected=a?Math.min(1,Math.max(0,(Math.abs(a.u-.5)-.32)/.18)):1;
      const opacity=expected*expected*(3-2*expected);
      let active=0;
      const hint=document.querySelector('#ui>.toast[data-layer="3d"]:is(.info,.arrival):not([data-notice],.out)');
      let note;
      if(b&&hint){
        const r=hint.getBoundingClientRect();
        note={text:hint.textContent,x:r.x,y:r.y,w:r.width,h:r.height};
        if(r.x<b.x-1||r.top<b.y-1||r.right>b.x+b.w+1||r.bottom>b.y+b.h+1||Math.abs((r.left+r.right)/2-b.cx)>1)
          issues.push('提示没有跟住画幅');
        if(isBall&&opacity>.005)for(const btn of document.querySelectorAll('#ui .world-frame [data-pw]')){
          const t=btn.getBoundingClientRect();
          if(t.left<r.right&&r.left<t.right&&t.top<r.bottom&&r.top<t.bottom)issues.push('场景提示挡住球面操作 '+btn.dataset.pw);
        }
      }
      if(b&&I.dest()!==id)issues.push('切换后地点改变');
      if(lessons||notices.filter(n=>n[1]===1.85).length>(id?1:0))issues.push('同地点重复教学或到达提示');
      for(const [key,selector]of Object.entries({frame:'.world-frame',keys:'.journey-tools',pet:'.traveler-seal'})){
        const el=document.querySelector('#ui '+selector);
        if(!el){
          if(b&&(key==='frame'||!isBall&&!a))issues.push('缺失 '+key);
          continue;
        }
        const style=getComputedStyle(el),r=el.getBoundingClientRect();
        const alpha=style.display==='none'||style.visibility==='hidden'?0:+style.opacity;
        items[key]={alpha,x:r.x,y:r.y,w:r.width,h:r.height,inert:el.inert};
        if(a&&!el.inert)issues.push('未禁用 '+key);
        if(!a&&el.inert)issues.push('未恢复焦点 '+key);
        for(const button of el.querySelectorAll('button')){
          if(a){button.focus({preventScroll:true});if(document.activeElement===button)issues.push('透明按钮抢焦点');}
          else if(!button.disabled&&button.getClientRects().length&&button.tabIndex>=0){
            active++;
            button.focus({preventScroll:true});
            if(document.activeElement!==button)issues.push('恢复后不可聚焦 '+key);
            button.blur();
          }
        }
        if(b&&opacity>.005){
          if(Math.abs(alpha-opacity)>.01)issues.push('控件透明度错误 '+key+' '+alpha);
          if(key==='frame'&&Math.max(Math.abs(r.x-b.x),Math.abs(r.y-b.y),Math.abs(r.width-b.w),Math.abs(r.height-b.h))>.7)issues.push('边框没有移动');
          if(key!=='frame'&&(r.left<b.x-2||r.top<b.y-2||r.right>b.x+b.w+2||r.bottom>b.y+b.h+2))issues.push('控件越出视窗 '+key);
        }
      }
      if(a&&!isBall&&opacity>.005){
        if(!layer||Math.abs(layer.alpha-opacity)>.002||layer.allocation!==1||layer.mapExpected&&layer.pixels<6)issues.push('画布 HUD 异常');
      }else if(layer&&opacity<=.00001)issues.push('藏起后重复合成');
      if(!a&&b&&!active)issues.push('终态无可用入口');
      if(!a&&document.body.classList.contains('world-changing'))issues.push('未移除动画状态');
      if(b&&saved!==JSON.stringify([S.planetBox,S.fpBox]))issues.push('改写位置偏好');
      if(gl.isContextLost()||gl.getError())issues.push('WebGL 出错');
      return {action,b,a:a&&{u:a.u,goal:a.goal,opacity,controls:a.controls},layer,items,active,note,notices,lessons,issues};
    }
    window.liveHUD=frame;
    const dbg=gl.getExtension('WEBGL_debug_renderer_info');
    return {W:G.W,H:G.H,ratio:devicePixelRatio,renderer:dbg&&gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)};
  },{size,site});
  data.setup=setup;
  assert(Math.abs(setup.ratio-+dpi)<.001,'没有按指定缩放渲染');
  const sample=async(action='',photo='')=>{
    const row=await page.evaluate(a=>liveHUD(a),action),n=data.frames.length;
    if(photo==='entering')photo=row.a?.u<.26?'open':'';
    data.frames.push(row);
    if(row.issues.length)data.issues.push({n,issues:row.issues});
    if(photo){
      const file=photo+'-'+String(n).padStart(3,'0')+'.png';
      data.photos.push(file);
      await page.screenshot({path:path.join(out,file),omitBackground:true});
    }
    return row;
  };
  const enter=async(kind,reverse)=>{
    if(kind==='open'&&!reverse){
      const b=await page.evaluate(()=>PP.WORLD_WINDOW.bounds());
      await page.mouse.dblclick(b.cx,b.cy);
    }else if(kind==='close'&&!reverse){
      await page.keyboard.press('KeyP');
      const button=await page.evaluate(()=>{
        const el=document.querySelector('.jy-actions [data-a=planet]');
        if(!el)throw Error('P 菜单中没有水晶球');
        el.scrollIntoView({block:'center',behavior:'instant'});
        const b=el.getBoundingClientRect(),x=b.left+b.width*.5,y=b.top+b.height*.5;
        if(!el.contains(document.elementFromPoint(x,y)))throw Error('水晶球按钮被遮挡');
        return {x,y};
      });
      await page.mouse.click(button.x,button.y);
    }else await page.keyboard.press('Enter');
    const goal=await page.evaluate(()=>PP.WORLD_WINDOW.transition()?.goal);
    assert.equal(goal,kind==='open'?0:1,'真实按键或鼠标没有触发 '+kind);
  };
  await sample('','ball');
  for(const action of ['open','close','open']){
    let n=0,p;
    const reverse=action==='open'&&data.frames.length>2;
    do{
      const photo=reverse?'':action==='open'?'entering':n<8?'close':'';
      const event=n===0?action:reverse&&n===9?'close':reverse&&n===16?'open':'';
      if(event&&input)await enter(event,reverse);
      p=await sample(input?'':event,photo);
      if(++n>95)throw Error('未完成 '+action);
    }while(p.a);
    await sample('',action+'-settled');write();
  }
  await sample('close');await sample();await sample();
  if(input)await page.keyboard.press('KeyQ');
  const folded=await sample(input?'':'cancel','minimal');
  assert(!folded.b&&!folded.active,'途中收回仍留世界控件');
  await sample('restore','restored');await sample('reduce','instant');
  await sample('resume');await sample('reduce','reversed-instant');
  write();
  if(site==='metro'){
    assert.equal(data.frames.at(-1).notices.filter(n=>n[0]==='打开地图选店铺').length,1,'进港短句应只出现一次');
    assert(data.frames.some(f=>f.note?.text==='打开地图选店铺'),'没有采到进港短句');
  }
  assert(data.frames.some(f=>f.layer&&f.layer.alpha>.2&&f.layer.alpha<.8),'没有半透的界面层');
  assert.equal(data.issues.length,0,JSON.stringify(data.issues.slice(0,4)));
  return {frames:data.frames.length,photos:data.photos.length,site,size,dpi};
}
runPlaytest(run,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:Math.max(880,size*2),height:Math.max(612,size+138)},
  async setup(page){
    page.setDefaultTimeout(150000);
    if(+dpi!==1){
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Emulation.setDeviceMetricsOverride',{...page.viewportSize(),deviceScaleFactor:+dpi,mobile:false});
    }
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  }
}).catch(e=>{data.error=String(e);write();console.error(e);process.exitCode=1;});
