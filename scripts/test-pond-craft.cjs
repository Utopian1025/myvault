// node scripts/test-pond-craft.cjs [输出目录] [winter|summer|spring|autumn|all]
// 北泉改成天然泉后取消直桥和铜荷灯。每条路线只放置一次，随后用正式按键与菜单走下浅滩再攀回岸。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const root=process.argv[2],pick=process.argv[3]||'winter';
async function examine(page){
  if(root)fs.mkdirSync(root,{recursive:true});
  const reports=[];
  const seasons=pick==='all'?['winter','summer','spring','autumn']:pick.split(/[\s,]+/);
  for(const id of seasons)assert.ok(['spring','summer','autumn','winter'].includes(id),'季节无效 '+id);
  for(const id of seasons){
    if(reports.length){
      await page.reload();
      await page.waitForFunction(()=>window.PP?.started);
    }
    const info=await page.evaluate(async id=>{
      const P=window.PP,I=P.isle,D=I.fpDebug,g=P.G,B=P.CITY;
      if(!P.g3.init()||!await P.g3.fullWorld())throw Error('正式世界渲染器未就绪');
      await P.AIRWAYS.warm('home');
      window.requestAnimationFrame=()=>0;
      g.save.flags.journalWelcome=1;
      const e=P.env.get();
      P.season=()=>id;
      let night=false;
      P.env.get=()=>({...e,season:id,holiday:null,time:{...e.time,phase:night?'night':'day',hour:night?21:13,light:night?.12:1},
        fx:{...e.fx,snow:0,rain:0,storm:false,dark:0,cloud:.17}});
      Object.assign(g.save.settings,{fpSpeed:1,seasonFix:id,fpQ:'fine',fpFov:76,fpFull:true,fpHands:true,fpKeysHide:true,fpMouse:false,islePix:false,fpDist:0,fpAdaptive:false});
      P.setView('isle');I.sync();I.fpStart();D.rebuild();
      const f=I.fpState(),c=document.querySelector('#stage'),ctx=c.getContext('2d');
      const pos=()=>[f.q.u,f.q.v,f.q.z];
      function check(ok,msg){if(!ok)throw Error(id+' '+msg+' '+JSON.stringify(pos()));}
      function stand(x,y){
        const h=D.surf(x,y,2.9);
        Object.assign(f.q,{u:x,v:y,z:h.z,lv:1});
        check(h.z>=-.8&&!D.blocked(...pos()),'站处有阻挡');
        f.safe={...f.q};f.okUV=[x,y];f.vz=0;f.jump=false;f.air=false;f.swim=false;f.under=false;
        f.keys.clear();f.auto=null;f.mapGoal=null;
      }
      function shoot(x,y,yaw,pitch,dim){
        stand(x,y);night=!!dim;
        f.yaw=yaw;f.pitch=pitch;
        for(let i=0;i<3;i++){
          f.last=performance.now();f.aimT=-Infinity;f.camZ=f.eyeH=f._camT=f._cam=null;
          ctx.clearRect(0,0,g.W,g.H);I.renderBack(ctx);I.renderFront(ctx);
        }
        const gl=P.g3.canvas().getContext('webgl2');
        check(!(gl.isContextLost()||gl.getError()||f._herr),'绘制失败 '+String(f._herr));
        const l=I.rect(),img=document.createElement('canvas');
        img.width=l.vw;img.height=l.vh;img.getContext('2d').drawImage(c,-l.vx0,-l.vy0);
        return {q:pos(),hot:D.hot()?.k,frame:img.toDataURL('image/jpeg',.962).split(',')[1]};
      }
      window.pondFrame=shoot;
      window.pondRun=(stage)=>{
        const state=()=>({q:pos(),swim:f.swim,air:f.air,auto:!!f.auto,stair:!!f.stair,under:f.under,at:f.atPond});
        const wet=stage==='rise';
        check(stage==='exit'?f.stair&&f.swim:wet?f.swim&&f.keys.has('up'):f.auto?.spring&&!f.swim,
          '没有进入 '+stage+' '+JSON.stringify(state()));
        let steps=0,far=0;
        while((wet?!f.atPond||f.under:stage==='exit'?f.stair:f.auto)&&steps++<630){
          const [x,y]=pos();
          f.last+=1000/60;D.tick(1/60);
          far=Math.max(far,Math.hypot(x-f.q.u,y-f.q.v));
          check(!D.bodyHits(...pos(),f.swim?1.3:7.8),'游泳、靠岸或浅滩穿模 '+stage+' '+steps);
        }
        check(steps>3&&steps<630&&far<.14,'路线超时或瞬移 '+stage+' '+JSON.stringify([steps,far,state()]));
        const q=state();
        if(stage==='exit'){
          check(!f.under&&!f.swim&&!B.inPond(f.q.u,f.q.v,-.4)&&Math.abs(f.q.v-9.631)<.1,'未落脚干岸');
          for(let i=0;i<90;i++)D.tick(1/60);
          check(!f.swim&&!f.air&&!D.blocked(...pos()),'攀岸后站立不稳');
        }else check(f.swim&&B.inPond(f.q.u,f.q.v,-.4)&&(wet?f.atPond&&!f.under:f.under),'目标水域或深度错误 '+JSON.stringify(q));
        return {...q,steps,far};
      };
      return {id,tri:D.cpu().p.length/9};
    },id);
    const shots=[],logs=[];
    async function frame(name,x=25,y=9.631,yaw=-Math.PI/2,pitch=-.66,dim=false){
      const {frame,hot,q}=await page.evaluate(p=>window.pondFrame(...p),[x,y,yaw,pitch,dim]);
      if(root)fs.writeFileSync(path.join(root,id+'-'+name+'.jpg'),Buffer.from(frame,'base64'));
      shots.push({name,hot,q});
      return hot;
    }
    await frame('arrival',25,10.1,-Math.PI/2,-.478);
    await frame('approach',19.85,4,0,-.285);
    await frame('return',27.08,9.67,-2.157,-.34);
    await frame('night',25,9.63,-Math.PI/2,-.478,true);
    async function menu(item){
      await page.keyboard.press('e');
      const btn=page.locator('button.sp[data-a="'+item+'"]:visible');
      assert.equal(await btn.count(),1,id+' 瞄准后 E 入口 '+item);
      await btn.evaluate(b=>b.click());
    }
    for(const x of [25,24.7,25.3,24.43,25.57]){
      const hot=await frame(x===25?'rim':'side-'+x,x,9.631,Math.atan2(4.14-9.631,25-x),-.71);
      assert.equal(hot,'fish',id+' 池口准星 '+x);
      await menu('dive');
      const dive=await page.evaluate(()=>window.pondRun('dive'));
      await page.keyboard.down('Space');
      const rise=await page.evaluate(()=>window.pondRun('rise'));
      await page.keyboard.up('Space');
      await page.keyboard.press('e');
      const exit=await page.evaluate(()=>window.pondRun('exit'));
      logs.push({x,dive,rise,exit});
    }
    assert.ok(logs.some(l=>l.dive.q[0]<25)&&logs.some(l=>l.dive.q[0]>25),'没有覆盖两侧入水路线');
    assert.equal(await frame('cast',25,9.631,-Math.PI/2,-.71),'fish',id+' 抛竿准星');
    await menu('fish');
    const cast=page.locator('button[data-b=""]:visible');
    assert.equal(await cast.count(),1,id+' 鱼饵菜单');
    await cast.evaluate(b=>b.click());
    const fishing=await page.evaluate(()=>{
      const f=PP.isle.fpState(),c=f.fish;
      if(c&&f.p.tool?.k==='rod')return {scene:c.scene,u:c.u,v:c.v,z:c.z,water:PP.CITY.inPond(c.u,c.v,-.25)};
    });
    assert.ok(fishing?.water&&fishing.scene==='home','鱼钩未落入真实泉面 '+JSON.stringify(fishing));
    await page.keyboard.press('l');
    assert.equal(await page.evaluate(()=>!!PP.isle.fpState().fish),false,'未能收竿');
    reports.push({...info,shots,logs,fishing});
    if(root)fs.writeFileSync(path.join(root,'report.json'),JSON.stringify(reports,null,2));
    console.log(JSON.stringify({id,tri:info.tri,shots:shots.length,walks:logs.length*2,fishing}));
  }
  return reports;
}
if(require.main===module)runPlaytest(examine,{viewport:{width:1138,height:750}}).catch(e=>{console.error(e);process.exitCode=1;});
