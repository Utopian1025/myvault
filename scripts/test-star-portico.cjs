'use strict';
// 只在开场指定站位。可交互区域通过正式拾取、E 和真实键盘验证，截图保留游戏提示。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,season='spring',time='day']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
async function play(page){
  const places=await page.evaluate(({season,time})=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,F=P.FORT,g=F.GATEI,S=P.G.save.settings;
    if(P.GLOBE.gatePins().sort().join()!==P.DEST.LIST.slice().sort().join())throw Error('地球仪标记没有覆盖全部地点');
    P.season=()=>season;
    Object.assign(S,{fpFull:true,fpMap:false,fpHands:true,fpMouse:false,fpKeysHide:true,fpDist:0,
      fpSpeed:1,isleBg:true,fpQ:'fine',islePix:false,weather:'sunny',seasonFix:season,gateSel:'metro'});
    const old=P.env.get(),hour=time==='night'?21.25:time==='dusk'?17.91:11.15;
    P.env.get=()=>({...old,holiday:null,time:{...old.time,phase:time,hour,light:hour>19?.04:hour>17?.55:1,rise:6,set:18.15}});
    P.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),frame=D.portalFrame(null);
    const at=(d,s)=>[g.c[0]+frame.nx*d-frame.ny*s,g.c[1]+frame.ny*d+frame.nx*s];
    const setups={
      walk:[at(-8,0),g.door,6.5],globe:[at(-1.075,0),g.globe,5.3],lever:[at(-.73,0),g.lever,4.01],
      'rest-0':[g.seats[0].front,g.seats[0].at,1.32],
      'rest-1':[g.seats[1].front,g.seats[1].at,1.32],
      'view-0':[at(-4.05,-2.61),g.seats[0].at,2.55],
      'view-1':[at(-4.05,2.61),g.seats[1].at,2.55],
      'roof':[g.c,g.door,59],
      'clock':[at(1.6,0),g.door,10.78]
    };
    window.gaze=name=>{
      const [[u,v],[x,y],z]=setups[name],ground=D.surf(u,v,g.z+1.65);
      if(!Number.isFinite(ground.z)||D.bodyHits(u,v,ground.z,7.8))throw Error('站位不通 '+[name,u,v,ground.z]);
      f.keys.clear();Object.assign(f.q,{u,v,z:ground.z,lv:1});
      f.p.n.energy=35;
      Object.assign(f,{air:false,vz:0,swim:false,under:false,crouch:false,crouchT:false,auto:null,pose:null,
        yaw:Math.atan2(y-v,x-u),pitch:Math.atan2((g.z+z-ground.z-7.2)/2.45,Math.hypot(x-u,y-v)),camZ:null,eyeH:7.2,_cam:null});
      return state();
    };
    window.state=()=>{
      const h=D.hot();
      return {pos:{...f.q},sel:S.gateSel,pitch:f.pitch,eye:f.eyeH,pose:f.pose,energy:f.p.n.energy,
        pick:h?.k,error:D.fpRange(h),collision:D.bodyHits(f.q.u,f.q.v,f.q.z+.03,7.62)};
    };
    return Object.keys(setups);
  },{season,time});
  const results={},snap=async name=>{
    await page.waitForTimeout(535);
    const value=await page.evaluate(()=>state());
    await page.screenshot({path:path.join(out,name+'.jpg'),quality:94});
    results[name]=value;
    fs.writeFileSync(path.join(out,'tour.json'),JSON.stringify(results,null,2));
    return value;
  };
  for(const name of places){
    await page.evaluate(name=>gaze(name),name);
    const v=await snap(name);
    assert(!v.collision,name+' '+JSON.stringify(v));
    const k=name.split('-')[0];
    if(!['globe','lever','rest'].includes(k))continue;
    assert.equal(v.pick,k,name+' '+JSON.stringify(v));assert(!v.error,v.error);
    await page.keyboard.press('e');
    if(k==='globe'){
      await page.locator('.routebook').waitFor({timeout:3000});
      await snap('book');await page.keyboard.press('Escape');
      await page.locator('.routebook').waitFor({state:'detached',timeout:2500});
    }else if(k==='lever'){
      await snap('turn');
      await page.waitForFunction(()=>state().sel!=='metro',null,{timeout:3700});
      await snap('chosen');
    }else{
      const sitting=await snap(name+'-sit');
      assert(sitting.pose==='sit'&&!sitting.collision&&sitting.energy>v.energy,JSON.stringify(sitting));
      // 以真实走出坐垫为准。首次编译新材质时，固定 197ms 有时只经过了一步。
      await page.keyboard.down('w');
      try{
        await page.waitForFunction(({u,v,z})=>{
          const s=state();
          return !s.pose&&!s.collision&&Math.hypot(s.pos.u-u,s.pos.v-v)>.6&&s.pos.z<z-.25;
        },sitting.pos,{timeout:2600});
      }finally{await page.keyboard.up('w');}
      const left=await snap(name+'-out');
      assert(!left.pose&&!left.collision&&left.pos.z<sitting.pos.z-.25&&Math.hypot(left.pos.u-sitting.pos.u,left.pos.v-sitting.pos.v)>.51,JSON.stringify(left));
    }
  }
  return {season,time,places:places.length,frames:Object.keys(results).length,choice:results.chosen.sel};
}
runPlaytest(play,{viewport:{width:990,height:660}}).catch(e=>{console.error(e);process.exitCode=1});
