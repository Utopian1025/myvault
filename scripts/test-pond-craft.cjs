// node scripts/test-pond-craft.cjs [输出目录] [winter|summer|spring|autumn|all]
// 桥面只在第一步设置位置，必须沿实桥完整走过并走回。其余相机为取景，不算手动抵达。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const root=process.argv[2],pick=process.argv[3]||'winter';
async function examine(page){
  if(root)fs.mkdirSync(root,{recursive:true});
  const reports=[];
  for(const id of (pick==='all'?['winter','summer','spring','autumn']:pick.split(','))){
    if(reports.length){
      await page.reload();
      await page.waitForFunction(()=>window.PP?.started);
    }
    const info=await page.evaluate(id=>{
      window.requestAnimationFrame=()=>0;
      const P=window.PP,I=P.isle,D=I.fpDebug,g=P.G,B=P.CITY;
      const e=P.env.get();
      P.season=()=>id;
      let night=false;
      P.env.get=()=>({...e,time:{...e.time,phase:night?'night':'day',hour:night?21:13,light:night?.12:1},
        fx:{...e.fx,snow:0,rain:0,storm:false,dark:0,cloud:.17}});
      Object.assign(g.save.settings,{fpSpeed:1,fpFull:true,fpHands:true,fpKeysHide:true,fpMouse:false,islePix:false,fpDist:0,fpAdaptive:false});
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
      window.quayTarget=index=>{
        const l=B.QUAY_LAMPS[index],x=index?26.63:23.37,y=4.24;
        stand(x,y);
        const dx=l.u-x,dy=l.v-y;
        const {hot}=shoot(x,y,Math.atan2(dy,dx),Math.atan2((l.z-f.q.z-7.2)*1.155,Math.hypot(dx,dy)*2.83),true);
        check(hot==='fixture'&&D.hot().id===l.pk&&!D.fpRange(D.hot()),'没有瞄准铜荷灯 '+JSON.stringify([D.hot()?.k,D.hot()?.id,l.pk]));
        return {pk:l.pk,at:pos()};
      };
      const logs=[];
      for(const y of [4,3.84,4.16,3.74,4.26]){
        stand(19.9,y);
        for(const sign of [1,-1]){
          f.keys.add('f');f.yaw=sign===1?0:Math.PI;f.pitch=0;
          let i=0,high=-9,min=10;
          while((sign===1?f.q.u<30.1:f.q.u>19.94)&&i++<300){
            D.tick(1/60);
            check(!f.swim&&!D.blocked(...pos())&&f.q.z>=-.4,'过桥穿模或掉入水中');
            high=Math.max(high,f.q.z);min=Math.min(min,f.q.z);
          }
          f.keys.clear();
          check(i<300&&high>=1.75&&high<=2.5,'没能沿桥通过 '+JSON.stringify({sign,i,high,min}));
          logs.push({y,sign,i,high,min,arrival:pos()});
        }
      }
      return {id,logs,tri:D.cpu().p.length/9};
    },id);
    const shots=[];
    for(const [name,...params] of [
      ['arrival',25,9.58,-Math.PI/2,-.478],['rim',25,9.58,-Math.PI/2,-.897],
      ['approach',19.85,4,0,-.285],['arches',27.08,9.67,-2.157,-.34],
      ['rail',25,4,-Math.PI/2,-.57],['night',25,9.58,-Math.PI/2,-.478,1]
    ]){
      const {frame,hot,q}=await page.evaluate(p=>window.pondFrame(...p),params);
      if(root)fs.writeFileSync(path.join(root,id+'-'+name+'.jpg'),Buffer.from(frame,'base64'));
      if(name==='rim')assert.equal(hot,'fish',id+' 池口准星');
      shots.push({name,hot,q});
    }
    const lightTests=[];
    for(const off of [true,false]){
      for(const index of [0,1]){
        const hit=await page.evaluate(i=>window.quayTarget(i),index);
        await page.keyboard.press('e');
        assert.equal(await page.evaluate(k=>!!PP.econ.E().fixtures?.[k],hit.pk),off,JSON.stringify(hit));
        lightTests.push({...hit,off});
      }
      const {frame}=await page.evaluate(()=>window.pondFrame(25,9.58,-Math.PI/2,-.478,true));
      if(root)fs.writeFileSync(path.join(root,id+(off?'-out':'-relit')+'.jpg'),Buffer.from(frame,'base64'));
    }
    reports.push({...info,shots,lightTests});console.log(JSON.stringify({id,tri:info.tri,shots:shots.length,walks:info.logs.length}));
  }
  return reports;
}
if(require.main===module)runPlaytest(examine,{viewport:{width:1138,height:750}}).catch(e=>{console.error(e);process.exitCode=1;});
