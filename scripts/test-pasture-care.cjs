// node scripts/test-pasture-care.cjs <目录> [宽度]
// 实钟完成喂牛到取奶。步行用游戏地图和碰撞，取景抽查准星上下左右是否被动物挡住。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs'),fs=require('node:fs'),path=require('node:path');
const folder=path.resolve(process.argv[2]),width=Number(process.argv[3])||1016;
fs.mkdirSync(folder,{recursive:true});
runPlaytest(async page=>{
  await page.exposeFunction('carePhoto',(name,data)=>{
    if(!/^[a-z0-9-]+$/i.test(name))throw Error(name);
    fs.writeFileSync(path.join(folder,name+'.png'),Buffer.from(data,'base64'));
  });
  const report=await page.evaluate(async()=>{
    const {isle:I,g3:g,G,env,COUNTRY:C,econ:E,DEST:Z}=PP,D=I.fpDebug,S=G.save.settings;
    const old=env.get(),sky={...old,time:{...old.time,hour:12,phase:'day'},fx:{wind:.19}};
    env.get=env.at=()=>sky;PP.season=()=>'summer';
    Object.assign(S,{fpFull:true,fpHands:true,fpDist:0,fpQ:'fine',fpKeysHide:true,fpMouse:false,islePix:false,fpAdaptive:false});
    if(!g.init()||!PP.JOURNEY.enter(true)||!await g.fullWorld())throw Error('无法展开');
    await PP.HORIZON.prepare('pasture').ready;I.travel('pasture');D.rebuild();D.nav();
    const f=I.fpState(),stage=document.getElementById('stage'),ctx=stage.getContext('2d');
    const gl=g.canvas().getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    if(!driver||/swiftshader|llvmpipe/i.test(driver))throw Error('硬件不可用 '+driver);
    const frames=[],routes=[],rays=[],actions=[],issues=[],real=PP.PET3DM.put,herd={};
    const pause=ms=>new Promise(r=>setTimeout(r,ms));
    PP.PET3DM.put=function(m,p,u,v,z,yaw,height){
      if(p.wild)herd[p.d.species]={u,v,z,yaw,watch:p.watch,anim:p.anim};
      return real.apply(this,arguments);
    };
    const draw=()=>{
      f.last=performance.now();f.mx=f.my=null;ctx.clearRect(0,0,stage.width,stage.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||gl.isContextLost()||gl.getError())throw Error(f._herr||'渲染失败');
    };
    const take=async name=>{
      frames.push({name,q:{...f.q},hot:D.hot()?.pk,at:Math.round(performance.now()),herd:{...herd}});
      await window.carePhoto(name,stage.toDataURL().split(',')[1]);
    };
    const check=(v,n)=>{if(!v)throw Error(n+' '+JSON.stringify({at:f.q,aim:f.aim,pk:D.hot()?.pk,herd}));};
    const press=()=>{
      for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'KeyE',key:'e',cancelable:true}));
    };
    const look=(yaw,pitch)=>{
      Object.assign(f,{yaw,pitch,_cam:null,_camT:null,aim:null,aimT:-Infinity,waitPick:null});
      g.cancelHover?.();draw();draw();draw();return D.hot();
    };
    async function sight(site,name){
      const {yaw,pitch}=f;
      for(const [x,y]of [[-.112,0],[.112,0],[0,-.054],[0,.054],[0,0]]){
        const hit=look(yaw+x,pitch+y);
        rays.push({name,x,y,pk:hit?.pk});
        if(hit?.site!==site||D.fpRange(hit)){
          issues.push({name,x,y,pk:hit?.pk,aim:f.aim});
          await take('miss-'+rays.length);
        }
      }
      await take(name);check(D.hot()?.site===site,name+' 正中被挡');
    }
    async function go(pk){
      const site=C.byPk('pasture',pk);
      D.mapToggle();D.mapRender(ctx,stage.width,stage.height);
      const map=D.mapState(),link=map.links.find(l=>l.p.site===site);
      if(link)D.mapClick(link.x+34,link.y+13);else D.mapClick(map.r.X(site.u),map.r.Y(site.v));
      check(f.mapGoal?.site===site,'地图选错 '+pk);
      let n=0;
      while((f.mapGoal||f.auto)&&n++<1600){
        D.tick(1/30);check(!D.blocked(f.q.u,f.q.v,f.q.z),'路线被挡 '+pk);
        if(n%10===0)draw();
      }
      check(n<1600&&!f.swim&&!f.air,'未到 '+pk);
      for(let i=0;i<12;i++)D.tick(1/30);
      routes.push({pk,n,q:{...f.q}});
      await sight(site,'site-'+pk);return site;
    }
    async function use(site,verb){
      check(C.action(site).verb===verb,'需要 '+verb+' 现在是 '+C.action(site).verb);
      press();const w=f.work;check(w?.verb===verb,'按 E 没有触发 '+verb);
      press();check(f.work===w,'连按重启 '+verb);
      const moments=verb==='milk'?[['scoop-',.248],['use-',.526],['pour-',.665],['upright-',.807]]:
        verb==='lineNest'?[['hold-',.251],['use-',.446],['settle-',.601],['spread-',.759]]:[['use-',.451]];
      const buffered=[];
      if(verb==='nest')moments.push(['over-',.659],['inside-',.816]);
      while(f.work){
        D.tick(1/30);draw();
        const pose=f._hero?.intent,progress=pose?.dur?pose.el/pose.dur:0;
        if(f.work&&moments.length&&progress>moments[0][1]){
          // 存图和 WebGL 同步可能跨过整段倾倒。先留下当时的像素和实际姿势，结束再编码。
          const name=moments.shift()[0]+verb,c=document.createElement('canvas');
          c.width=stage.width;c.height=stage.height;c.getContext('2d').drawImage(stage,0,0);
          const items=f._hero.objects.map(x=>x.key);
          buffered.push({name,c,progress,items});
          frames.push({name,q:{...f.q},at:Math.round(performance.now()),herd:{...herd},progress,items});
        }
        check(performance.now()-w.t0<w.dur+2800,'超时 '+verb);await pause(27);
      }
      actions.push({verb,ms:Math.round(performance.now()-w.t0)});
      for(const {name,c}of buffered)await window.carePhoto(name,c.toDataURL().split(',')[1]);
      if(verb==='milk')check(buffered.some(x=>x.name==='use-milk'&&x.items.includes('dropMilk')),'未拍到倾倒');
      if(verb==='lineNest')check(buffered.some(x=>x.name==='settle-lineNest'&&x.items.includes('looseStraw')),'未拍到垫草过槛');
      draw();
    }
    const rest=async(ms,tag)=>{
      const t=performance.now();while(performance.now()-t<ms){D.tick(1/30);draw();await pause(32);}
      await take(tag);
    };
    const bag=k=>E.E().bag[k]||0;
    E.give('fieldMulch',1);
    const start={egg:bag('henegg'),wool:bag('combedwool'),milk:bag('freshmilk')};
    const trough=await go(7131);
    await use(trough,'feed');
    const stamp=performance.now();
    let next=0,arrived=null,low=0,ticks=0;
    const cuts=[460,2840,4780,6820,8680,11180];
    while(C.state(trough).stage===2){
      D.tick(1/30);draw();ticks++;
      const ms=performance.now()-stamp,a=herd.cow;
      if(a&&Math.hypot(a.u-trough.u,a.v-trough.v)<2.529&&Math.sin(a.yaw)>.981){
        arrived??=Math.round(ms);if(!a.watch)low++;
      }
      if(ms>=cuts[next]){
        const at=next++;await take('graze-'+at);
        if(at===3){S.fpDist=f.camD=4.5;draw();draw();await take('third');S.fpDist=f.camD=0;}
      }
      check(ms<15420,'吃草未结束');await pause(29);
    }
    check(arrived&&low>1,'牛没有走到矮口进食');
    await sight(trough,'milk');await use(trough,'milk');
    check(bag('freshmilk')===start.milk+1,'奶量不对');press();check(!f.work,'重复装奶');
    const stand=await go(7132);await use(stand,'fleece');
    await rest(5630,'after-fleece');await sight(stand,'return-fleece');
    check(bag('combedwool')===start.wool+1,'梳毛数量不对');
    const nest=await go(7130);await use(nest,'nest');await use(nest,'lineNest');
    await rest(5470,'after-nest');await sight(nest,'return-nest');
    check(bag('henegg')===start.egg+2&&!bag('fieldMulch'),'鸡蛋或麦秸数量不对');
    return {driver,frames,rays,routes,issues,actions,arrived,low,ticks};
  });
  fs.writeFileSync(path.join(folder,'care.json'),JSON.stringify(report,null,2));
  if(report.issues.length)throw Error('邻近准星失败 '+JSON.stringify(report.issues));
  return {...report,frames:report.frames.length,rays:report.rays.length};
},{nativeGPU:true,viewport:{width,height:Math.round(width*.644)+45},async setup(page){
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    const now=Date.now,day=new Date(now());day.setHours(12,5,0,0);const shift=+day-now();
    Date.now=()=>now()+shift;
    let seed=9747;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  });
}}).catch(error=>{console.error(error);process.exitCode=1;});
