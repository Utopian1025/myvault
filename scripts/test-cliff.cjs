// node scripts/test-cliff.cjs [证据目录] [summer|winter] [full]
// 真实按键重放旧档中的受困点，再用同一控制器扫过不规则的岛壳。仅在每次出发时设置位置。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,season='summer',extent]=process.argv.slice(2);
if(out)fs.mkdirSync(out,{recursive:true});
const old={u:51.27,v:40.47,z:-16.75,lv:0,yaw:3.691,pitch:-.15};
async function cliff(page){
  const result=await page.evaluate(async({season,old})=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,S=P.G.save.settings,C=P.CITY;
    const env=P.env.get();
    P.env.get=()=>({...env,season,time:{...env.time,phase:'day'},fx:season==='winter'?{snow:1}:{}});
    P.season=()=>season;
    Object.assign(S,{fpMouse:false,fpSpeed:1,fpFull:true,fpMap:false,fpKeysHide:true,fpDist:0,
      fpQ:'fine',islePix:false,fpLast:{...old,t:Date.now()}});
    if(!P.g3.init())throw Error('WebGL 2');
    P.setView('isle');I.sync();I.fpStart();
    const pos=()=>{const q=I.fpState().q;return [q.u,q.v,q.z].map(x=>+x.toFixed(4));};
    const tick=n=>{for(let i=0;i<n;i++)D.tick(1/30);return pos();};
    const valid=()=>{
      const f=I.fpState(),{u,v,z,lv}=f.q;
      if(f.swim||f.air||lv<1||z<-.5||D.blocked(u,v,z)||Math.abs(D.surf(u,v,z+.15).z-z)>.12)
        throw Error('落脚点异常 '+JSON.stringify(f.q));
      return pos();
    };
    const restored=valid();
    tick(10);valid();
    const angle=21*Math.PI/120;
    function spawn(q,yaw=angle){
      const f=I.fpState();
      Object.assign(f.q,q);
      f.keys.clear();
      Object.assign(f,{air:false,vz:0,swim:false,under:false,auto:null,pose:null,glide:false,
        pitch:-.365,yaw,mx:null,my:null,fade:0,crouch:false,crouchT:false,safe:{...f.q},
        okUV:[f.q.u,f.q.v,f.q.z],safeT:null,stuckT:0,lastP:null,offT:0,offTold:false,spd:0});
    }
    function origin(t){
      const r=C.rimR(t);
      for(let d=3.5;d>.15;d-=.3){
        const u=24+Math.cos(t)*(r-d),v=24+Math.sin(t)*(r-d),z=D.surf(u,v,1.1).z;
        if(Number.isFinite(z)&&z>=-.5&&!D.blocked(u,v,z)&&!D.bodyHits(u,v,z,7.8))return {u,v,z,lv:1};
      }
    }
    const canvas=document.createElement('canvas');canvas.width=P.G.W;canvas.height=P.G.H;
    const ctx=canvas.getContext('2d'),gl=P.g3.canvas().getContext('webgl2');
    function picture(){
      const f=I.fpState();
      f.last=performance.now();f.mx=f.my=null;f._cam=null;
      ctx.clearRect(0,0,canvas.width,canvas.height);I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||gl.isContextLost()||gl.getError())throw Error('渲染失败 '+(f._herr?.message||''));
      return canvas.toDataURL('image/jpeg',.91).split(',')[1];
    }
    // 恢复旧受困档、没有历史点、历史点也在岩壁，分别检查自动恢复与 R。
    spawn(old);I.fpState().safe=null;tick(2);
    const auto=valid();
    spawn(old);
    window.edge={P,I,D,C,S,tick,pos,valid,spawn,origin,picture,angle};
    return {restored,auto,season,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)};
  },{season,old});
  const snap=async name=>{
    if(!out)return;
    const b64=await page.evaluate(()=>edge.picture());
    fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(b64,'base64'));
  };
  const tick=n=>page.evaluate(n=>edge.tick(n),n);
  await page.keyboard.press('r');
  result.repaired=await page.evaluate(()=>edge.valid());
  assert(Math.hypot(result.restored[0]-old.u,result.restored[1]-old.v)<14,'读档后偏离原方位太远');
  result.start=await page.evaluate(async()=>{
    const {P,D,origin,spawn,angle,tick,valid}=edge;
    D.nav();await P.HORIZON.prepare(null).ready;
    spawn(origin(angle));tick(2);return valid();
  });
  await snap('01-start');
  await page.keyboard.down('w');await tick(44);await page.keyboard.up('w');
  result.edge=await tick(24);await snap('02-edge');
  assert(result.edge[2]>=-.5,'掉入悬岩');
  await page.evaluate(()=>{const f=edge.I.fpState();f.yaw=edge.angle+Math.PI;f.pitch=-.15;});
  await page.keyboard.down('w');
  result.reverse=await tick(30);await snap('03-back');
  assert(Math.hypot(result.reverse[0]-result.edge[0],result.reverse[1]-result.edge[1])>.75,'岛沿不能往回走');
  await page.keyboard.down('Shift');result.jumps=[];
  for(let i=0;i<3;i++){
    if(await page.evaluate(()=>!edge.I.fpState().air))await page.keyboard.press('Space');
    result.jumps.push(await tick(24));
  }
  await page.keyboard.up('Shift');await page.keyboard.up('w');
  await tick(26);result.end=await page.evaluate(()=>edge.valid());await snap('04-return');
  await page.keyboard.press('q');
  const saved=await page.evaluate(()=>edge.S.fpLast);
  assert(saved?.lv>=1&&saved.z>=-.5,'写回了受困坐标');
  await page.keyboard.press('f');await tick(4);
  result.resume=await page.evaluate(()=>edge.valid());
  await page.keyboard.press('r');await tick(4);
  result.rescue=await page.evaluate(()=>edge.valid());
  // 这块窄草沿能够站立，重新开局可能把它当成最后的安全点。R 必须真的带玩家离开原地。
  const lip=await page.evaluate(()=>{
    edge.spawn({u:49.0443,v:39.4656,z:-.25,lv:1});
    edge.tick(3);return edge.valid();
  });
  await page.keyboard.press('r');await tick(4);
  result.lip=await page.evaluate(()=>edge.valid());
  const shift=Math.hypot(lip[0]-result.lip[0],lip[1]-result.lip[1]);
  assert(shift>.5&&shift<5,'从同一块窄台救援失败 '+shift);

  // 搜索可以从正常净高处钻入的真实低梁，在梁下松 Ctrl 和起跳，再沿原路退出来。
  result.beam=await page.evaluate(()=>{
    const {I,D,S,pos,spawn,valid}=edge;
    const f=I.fpState();
    const key=(code,held)=>window.dispatchEvent(new KeyboardEvent(held?'keydown':'keyup',{code,key:code,cancelable:true}));
    const n=D.nav(),step=3.4/60;
    let low=null;
    for(let lv=1;lv<=3&&!low;lv++)for(let i=0;i<n.g[lv].length&&!low;i++){
      if(n.g[lv][i]!==1)continue;
      const w=Math.sqrt(n.g[lv].length),u=i%w*.5-20,v=Math.floor(i/w)*.5-20,z=n.h[lv][i];
      if(z<-.4||D.blocked(u,v,z)||D.waterAt(u,v)?.z>=z)continue;
      for(const a of [0,Math.PI*.5,Math.PI,Math.PI*1.5]){
        const dx=step*Math.cos(a),dy=step*Math.sin(a);
        let under=0;
        for(let j=1;j<=22;j++){
          const x=u+j*dx,y=v+j*dy;
          if(D.surf(x,y,z+1).z!==z||D.blocked(x,y,z,4.2))break;
          under=D.blocked(x,y,z,7.8)?under+1:0;
          if(under>=5&&!D.col(x,y,z+7.8,z+9.1).length){
            low={u,v,z,lv,a,j};break;
          }
        }
        if(low)break;
      }
    }
    if(!low)throw Error('缺少可钻进的低梁样本');
    const {u,v,z,lv,a,j}=low;
    spawn({u,v,z,lv},a);S.fpAutoJump=false;
    key('ControlLeft',true);key('KeyW',true);
    for(let i=0;i<j;i++)D.tick(1/60);
    key('KeyW',false);key('ControlLeft',false);D.tick(1/60);
    const start=pos();
    if(!f.crouch||!D.blocked(...start,7.8)||D.blocked(...start,4.2))throw Error('梁下松键把头送进横梁 '+JSON.stringify({start,low}));
    key('Space',true);key('Space',false);
    for(let i=0;i<60;i++){
      D.tick(1/60);
      if(!f.crouch||D.blocked(f.q.u,f.q.v,f.q.z,4.2))throw Error('起跳撞进横梁 '+pos());
    }
    if(f.air)throw Error('低梁下起跳未落地');
    key('KeyS',true);
    for(let i=0;i<=j+10&&f.crouch;i++)D.tick(1/60);
    key('KeyS',false);S.fpAutoJump=true;
    if(f.crouch)throw Error('不能从横梁下退出 '+pos());
    return {from:[u,v,z],under:start,end:valid()};
  });

  const cases=[['walk',30,extent==='full'?240:48,1],['diagonal',60,48,1],['run',20,48,1],['jump',120,24,1]];
  if(extent==='full')cases.push(['jump',30,120,1],['diagonal',20,120,2.5],['run',60,120,.5]);
  const sheets=[];
  for(const [style,hz,angles,speed] of cases){
    const sheet=await page.evaluate(({style,hz,angles,speed})=>{
      const {I,D,C,S,pos,spawn,origin}=edge,f=I.fpState();
      const result={style,hz,angles,speed,trials:0,ticks:0,water:0,overlap:0,rock:0,shifts:0,records:[],errors:[]};
      const key=(code,held)=>window.dispatchEvent(new KeyboardEvent(held?'keydown':'keyup',{code,key:code,cancelable:true}));
      const jump=()=>{key('Space',true);key('Space',false);};
      const diagonal=style==='diagonal';
      S.fpSpeed=speed;
      for(let i=0;i<angles;i++){
        const t=2*Math.PI*i/angles,q=origin(t);
        if(!q)continue;
        spawn(q,t-(diagonal?Math.PI/4:0));
        result.trials++;
        const r={i,from:pos(),minZ:q.z};
        const fail=(reason,extra)=>{
          if(!r.issue)r.issue=reason;
          if(result.errors.length<6)result.errors.push({i,reason,at:pos(),extra});
        };
        function advance(seconds,spam=false){
          for(let k=0;k<Math.round(seconds*hz);k++){
            if(spam&&k%Math.round(hz*.2)===0&&!f.air)jump();
            const {u,v,z}=f.q;
            D.tick(1/hz);result.ticks++;
            const p=f.q;
            if(![p.u,p.v,p.z].every(Number.isFinite))throw Error('非有限坐标');
            if(f.swim){
              if(!C.inPond(p.u,p.v,.5)||D.bodyHits(p.u,p.v,p.z))fail('池外入水或身体碰撞');
              return;
            }
            r.minZ=Math.min(r.minZ,p.z);
            if(p.z<-.5&&!C.inPond(p.u,p.v,.5)){result.rock++;fail('跌落岛壳');}
            if(D.blocked(p.u,p.v,p.z)){result.overlap++;fail(f.air?'空中碰撞':'站立碰撞');}
            if(Math.hypot(p.u-u,p.v-v)>15*speed/hz+.511||z-p.z>Math.max(1.76,70/hz+.1)){
              result.shifts++;fail('不连续位移',[u,v,z]);
            }
          }
        }
        const move=()=>{key('KeyW',true);if(diagonal)key('KeyD',true);};
        move();
        if(style==='run'||style==='jump')key('ShiftLeft',true);
        if(style==='jump'){advance(.17);jump();}
        advance(1.45);f.keys.clear();
        if(!f.swim)advance(.8);
        r.edge=pos();
        if(!f.swim){
          f.yaw+=Math.PI;move();advance(1);r.reverse=pos();
          if(!f.swim){key('ShiftLeft',true);advance(1.95,true);}
          f.keys.clear();if(!f.swim)advance(.7);
        }
        if(f.swim)result.water++;
        else if(Math.hypot(f.q.u-24,f.q.v-24)>C.rimR(t)-.5)fail('未从岛沿脱离');
        r.end=pos();r.swim=!!f.swim;result.records.push(r);
      }
      return result;
    },{style,hz,angles,speed});
    if(out)fs.writeFileSync(path.join(out,style+'-'+hz+'.json'),JSON.stringify(sheet,null,2));
    delete sheet.records;
    assert(sheet.trials>angles*.8,'有效起点不足');
    assert(!sheet.errors.length,JSON.stringify(sheet));
    sheets.push(sheet);
  }
  result.sweeps=sheets;
  if(out)fs.writeFileSync(path.join(out,'trace.json'),JSON.stringify(result,null,2));
  return result;
}
runPlaytest(cliff,{viewport:{width:1060,height:620},setup:page=>page.addInitScript(()=>{
  window.requestAnimationFrame=()=>0;
  let seed=73678;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
})}).catch(e=>{console.error(e);process.exitCode=1;});
