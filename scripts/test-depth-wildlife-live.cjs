// node scripts/test-depth-wildlife-live.cjs 输出目录 [cat] [meadow,canopy,grotto]
// 真实 Worker 构建、渲染和按键，验证谷内野兽能够近看、对焦、记录和让路。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const [out,who='cat',places='meadow,canopy,grotto']=process.argv.slice(2),dir=path.resolve(out);
const twice=process.argv.includes('--same-time');
const report={who,places,twice,shots:[]},write=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
fs.mkdirSync(dir,{recursive:true});
async function play({who,places,twice}){
  function observer(L,a,r,offset=0){
    const K=2.83/1.155,pin=L.pins[L.craftData.pin],possibles=[];
    for(let k=0;k<36;k++){
      const turn=a.yaw+offset+Math.PI*k/18,x=a.u+r*Math.cos(turn),y=a.v+r*Math.sin(turn);
      const q={u:x,v:y,z:L.ground(x,y)};
      if(q.z==null||L.edge(x,y)<.766||L.roof(x,y)<q.z+7.5||L.water(x,y)!=null||Math.hypot(x-pin.u,y-pin.v)<4.381)continue;
      if(L.solids.some(s=>s.z<q.z+7&&s.h+s.z>q.z+.097&&Math.hypot(x-s.u,y-s.v)<s.r+.741))continue;
      const yaw=Math.atan2(a.v-y,a.u-x),pitch=Math.atan2(a.z+a.height*.541-q.z-5.836,K*r);
      possibles.push({q,yaw,pitch,turn:Math.abs(Math.atan2(Math.sin(a.yaw+offset-turn),Math.cos(a.yaw+offset-turn)))});
    }
    return possibles.sort((a,b)=>a.turn-b.turn);
  }
  const P=window.PP,I=P.isle,D=I.fpDebug,V=D.vale,G=P.g3,Y=P.DEPTH_LAND;
  const S=P.G.save.settings,F=P.FIELDWORK,J=P.journal,E=P.econ;
  Object.assign(S,{fpKeysHide:true,fpMap:false,fpMouse:false,fpHands:true,fpFull:true,fpAutoJump:false,
    fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:76,fpSpeed:1,weather:'clear',seasonFix:'spring',
    worldHigh:false,sound:false,reduceMotion:false,quiet:true});
  const env=P.env.get();
  let phase='day';
  P.env.get=()=>({...env,season:'spring',holiday:null,time:{...env.time,hour:phase==='day'?10.3:21,phase,
    light:phase==='day'?1:0,minutes:phase==='day'?618:1260,rise:6,set:18.15},fx:{}});
  P.season=()=>'spring';P.G.save.flags.journalWelcome=1;
  const ok=(p,msg)=>{if(!p)throw Error(msg);};
  ok(G.init(),'WebGL');G.warmDepth();ok(P.JOURNEY.enter(true),'未进入');
  const f=I.fpState(),q=f.q,dt=1.85/96;
  f.keys.clear();f.mx=f.my=null;
  f.p.d.species=who;f.p.d.coat=P.SPECIES[who].coats[0];f.p.pal=P.SPR.PAL[who][f.p.d.coat];f.p.d.seed=91;
  const cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
  const ctx=cv.getContext('2d'),gl=G.canvas().getContext('webgl2');
  const real=performance.now.bind(performance),pause=ms=>new Promise(r=>setTimeout(r,ms));

  const W=P.DEPTH_WILDLIFE,active=[];
  const result={frames:0,seen:[],issues:[],pairs:0,dodged:0,duplicate:0};
  let time=91233,watch='';
  const step=()=>{
    f.last=time+=dt*1000;D.tick(dt);result.frames++;
    ok(!f._herr&&!f.under&&Number.isFinite(q.u+q.v+q.z),'运动失效 '+watch+' '+f._herr);
  };
  const press=(code='KeyE')=>{
    for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code,key:code.slice(-1).toLowerCase(),bubbles:true,cancelable:true}));
  };
  const render=(mode='eye')=>{
    f._camT=f._cam=null;f.camD=S.fpDist=mode==='follow'?7.4:0;
    ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
    const a=f._hero,c=D.cam();
    ok(a?.frame&&!gl.getError()&&!gl.isContextLost(),'没有图像 '+f._herr);
    ok(mode!=='follow'||c.third>=.33,'跟随机位未生效 '+watch);
    return c;
  };
  async function shot(L,id){
    const old=performance.now;
    performance.now=()=>time;
    try{
      let pos;
      for(const mode of ['eye','follow']){
        const c=render(mode),a=W.current(L);
        ok(a,'无动物 '+id);
        if(!pos)pos=a;
        else{ok(JSON.stringify(pos)===JSON.stringify(a),'切镜位移 '+id);result.pairs++;}
        await capture({id:id+'-'+mode,xyz:[q.u,q.v,q.z],camera:c.eye,bearing:[f.yaw,f.pitch],animal:a,at:V.nearby()?.type},cv.toDataURL('image/jpeg',.968).split(',')[1]);
      }
    }finally{performance.now=old;S.fpDist=0;f.camD=0;}
  }
  for(const lid of places.split(',')){
    const id=Object.keys(F.chambers).find(k=>F.chambers[k].id===lid),room=F.chambers[id];
    const m=Y.level(lid),p=m.pins[room.i];
    const current={rev:2,id:lid,u:p.u,v:p.v,z:p.z,yaw:0,pitch:-.338};

    S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:current};f.depth=null;V.restore();
    const start=real();watch=id;
    ok(f.depth,'恢复失败 '+id);
    while(f.depth.pending){step();await pause(7);ok(real()-start<78000,'超时 '+id+' '+JSON.stringify(V.cache.debug));}
    for(let k=0;k<17;k++)step();
    const L=V.land(),pin=L.pins[room.i],sites=L.craftData?.sites;

    ok(L.wallRibs?.refs?.length&&L.wallRibs?.points?.length,'离线镜头索引未到达 '+lid);
    active.push(L);
    const old=performance.now;performance.now=()=>time;
    try{
      for(phase of ['day','night']){
        const prefix=id+'-'+phase;
        // 模拟退回真实入口再进场，沿用该存档当下的食物、水量及遮蔽。
        const eco=P.DEPTH_ECO.read(lid);
        const far={u:pin.u+63,v:pin.v,z:pin.z};
        W.dyn(new G.Mesh(),L,{player:far,t:time*.001,eco});
        Object.assign(q,{u:pin.u,v:pin.v,z:pin.z});f.yaw=0;f.pitch=-.413;f._hero=null;
        step();render();
        const start=W.current(L);ok(start,'生境没有来客 '+prefix+' '+JSON.stringify(eco));
        const angle=phase==='day'?-.653:.563;
        let chosen;
        for(const length of [start.r>1.49?5.96:4.693,4.98,5.83,3.931]){
          for(const v of observer(L,start,length,angle)){
            if(L.pins.some(p=>p.i!==pin.i&&Math.hypot(p.u-v.q.u,p.v-v.q.v)<3.33))continue;
            if(!W.nearby(L,{...v,p:f.p,depth:{index:L.index}}))continue;
            Object.assign(q,v.q);
            Object.assign(f,{yaw:v.yaw,pitch:v.pitch,air:false,vz:0,_hero:null,camZ:null,eyeH:null});
            step();render();
            const eye=f._hero?.eyeWorld||[q.u,q.v,q.z+5.836];
            const a=W.current(L);
            f.yaw=Math.atan2(a.v-eye[1],a.u-eye[0]);
            f.pitch=Math.atan2(a.z+a.height*.541-eye[2],2.83*Math.hypot(a.u-eye[0],a.v-eye[1])/1.155);
            step();render();
            if(V.nearby()?.type==='glimpse'){chosen=v;break;}
          }
          if(chosen)break;
        }
        ok(chosen,'找不到安稳的观察位置 '+prefix+' '+JSON.stringify([q,start,V.nearby()?.type,f.pitch,f.yaw]));
        const a=W.current(L),before=J.memories(f.p).length;
        f.yaw+=.19;ok(V.nearby()?.type!=='glimpse','侧身仍拦 E');f.yaw-=.19;
        await shot(L,prefix+'-approach');
        step();render();
        ok(V.nearby()?.type==='glimpse','第一人称复位后不再能观察');
        press();step();
        const row=J.memories(f.p).find(e=>e.place===id&&e.id===a.species&&e.pk===a.pk&&e.kind==='observe');
        ok(row&&J.memories(f.p).length===before+1,'未记录实际观察 '+prefix+' '+JSON.stringify([a,V.nearby()?.type]));
        ok(!f.depth.work&&!f.depth.go&&!f.depth.request,'观察时误去手工点 '+prefix);
        for(let j=0;j<23;j++){step();render();}
        await shot(L,prefix+'-look');
        // 从观察点实际按下 W 和疾跑，不能穿进同伴身上。
        f.keys.add('f');f.keys.add('run');S.fpSpeed=1.5;
        let mind=Infinity,move=false;const track=[];const from={...q};
        // 计时只由游戏的 render→fpTick 前进。同一时戳重绘验证不会磨掉已积累的脚步。
        for(let j=0;j<60;j++){
          time+=dt*1000;render();result.frames++;
          const v=W.current(L);ok(v,'靠近时动物消失 '+prefix);
          if(j%20===0)track.push({j,speed:Math.hypot(f.stride.vx,f.stride.vy),q:{...q}});
          if(twice&&j%2===0){
            const before=[f.stride.vx,f.stride.vy,q.u,q.v,q.z];
            render();
            const dif=[f.stride.vx,f.stride.vy,q.u,q.v,q.z].map((s,i)=>Math.abs(s-before[i]));
            ok(dif.every(x=>x<1e-6),'重复绘制改变步速或位置 '+prefix+' '+[j,...dif]);
            result.duplicate++;
          }
          mind=Math.min(mind,Math.hypot(q.u-v.u,q.v-v.v));move||=v.dodge;
        }
        f.keys.clear();S.fpSpeed=1;for(let j=0;j<14;j++)step();
        if(move)result.dodged++;
        ok(Math.hypot(q.u-from.u,q.v-from.v)>3.2,'疾跑步幅丢失 '+prefix+' '+JSON.stringify(track));
        ok(mind>a.width+.317,'上前时身体相撞 '+prefix+' '+mind);
        result.seen.push({track,advance:Math.hypot(q.u-from.u,q.v-from.v),prefix,mind,move,actor:a.species,pk:a.pk,resources:[eco.food,eco.wet,eco.fauna,eco.cover],text:row.text});
      }
    }finally{performance.now=old;}
  }
  result.issues=V.cache.debug.issues;
  V.cache.dispose();
  ok(!V.cache.cells.size&&active.every(L=>!L.wallRibs&&!W.current(L)),'离开后岩壁索引或近景兽群未释放');
  result.released=active.length;return result;
}
runPlaytest(async page=>{
  await page.exposeFunction('capture',(info,data)=>{
    report.shots.push(info);write();console.log(info.id,info.gap);
    fs.writeFileSync(path.join(dir,info.id+'.jpg'),Buffer.from(data,'base64'));
  });
  report.result=await page.evaluate(play,{who,places,twice});
  write();assert.equal(report.result.issues.length,0);
  assert.equal(report.result.seen.length,places.split(',').length*2);
  assert.equal(report.result.dodged,report.result.seen.length);
  assert.equal(report.result.duplicate,twice?report.result.seen.length*30:0);
  assert.equal(report.result.pairs,report.result.seen.length*2);
  return report.result;
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1120,height:690},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(e=>{report.error=String(e.stack||e);write();console.error(e);process.exitCode=1;});
