// 开发验收素材。使用 test-country-threshold 的实走入口和键盘，手磨的材料结算由实际时钟驱动。
// 输出一组 25 Hz 的采样帧。前 16 秒沿检查机位观察结构，末两段通过按键推磨。
// 这里只核对画面、动作和资源流转，屏幕刷新间隔由实时测试另测。
'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function filmTest(page,info,out,width,height,mode){
  page.setDefaultTimeout(600000);
  const film=await page.evaluate(async ({mode,width,height})=>{
    const P=PP,I=P.isle,D=I.fpDebug,f=I.fpState(),gl=P.g3.canvas().getContext('webgl2');
    const stage=document.createElement('canvas'),photo=document.createElement('canvas');
    stage.width=photo.width=width;stage.height=height;photo.height=height-44;
    const x=stage.getContext('2d'),y=photo.getContext('2d');
    D.nav();
    let t=88415;
    const actual=performance.now.bind(performance);
    performance.now=()=>t;
    const points=[];
    const sight=(n)=>{
      const s=n/25,pan=(t)=>t*t*(3-2*t);
      if(s<5){
        const p=pan(s/5);
        return [24+1.9*p,42.68-.62*p,30.341,28.33,19.95];
      }
      if(s<9){
        const p=pan((s-5)/4);
        return [30,33.62-2.33*p,30,25.78,7.75-.632*p];
      }
      const p=pan((s-9)/7);
      return [29.44+.95*p,29.29-.431*p,30,25.76,6.53-.32*p];
    };
    const wheat=()=>(P.econ.E().bag.wheat||0),flour=()=>(P.econ.E().bag.breadflour||0);
    P.econ.give('wheat',2);const start=[wheat(),flour()];
    const site=P.COUNTRY3D.sites('farm').find(q=>q.pk===7103);
    const initial=t,frames=mode==='shots'?[0,62,124,125,175,224,225,288,346,399,400,410,421,434,451,469,475,499,500,510,521,535,559,570,577,599]:Array.from({length:600},(_,i)=>i);
    for(const n of frames){
      t=initial+n*40;
      if(n<400){
        const [u,v,a,b,h]=sight(n),z=D.surf(u,v,2.26).z;
        if(!Number.isFinite(z)||D.bodyHits(u,v,z,7.8))throw Error('不能站立 '+[u,v,z,n]);
        Object.assign(f.q,{u,v,z,lv:1});
        Object.assign(f,{yaw:Math.atan2(b-v,a-u),vz:0,air:false,swim:false,under:false,auto:null,pose:null,crouch:false,crouchT:false,eyeH:null,camZ:null,_cam:null,_camT:null,aim:null,aimT:-Infinity,waitPick:null});
        P.g3.cancelHover?.();
        const target=P.DEST.surfZ('farm',30,28)+h;
        f.pitch=Math.atan2(target-z-P.PROTAGONIST.eyeLevel(f.p),Math.hypot(a-u,b-v)*2.45);
      }else{
        if(n===400||n===500){
          P.G.save.settings.fpDist=f.camD=n===400?5.4:0;
          Object.assign(f,{shoulder:null,orbit:null,_cam:null,_camT:null,aim:null,aimT:-Infinity,waitPick:null});
          if(n===400){
            D.walkField(site);
            let i=0;
            while((f.mapGoal||f.auto)&&i++<340)D.tick(1/40);
            if(i>=340||Math.hypot(f.q.u-site.u-P.COUNTRY3D.millSeat,f.q.v-site.v)>.002)throw Error('走不到磨前 '+JSON.stringify(f.q));
          }
        }
        if(n===410||n===510){
          const pick=D.hot();
          if(pick?.site!==site||pick.viaSieve)throw Error('目标不在 '+JSON.stringify([n,pick?.label,f.yaw,f.pitch]));
          await window.ruralE();
          if(f.work?.verb!=='grind')throw Error('没接到按键');
        }
        D.tick(1/25);
      }
      const {u,v,z}=f.q;
      for(let j=0;j<(mode==='shots'||[0,125,225,400,500].includes(n)?2:1);j++){
        x.clearRect(0,0,width,height);f.last=t;I.renderBack(x);I.renderFront(x);
        if(f._err||f._herr||f._petError||gl.getError()||gl.isContextLost())throw Error('渲染失败 '+n);
      }
      const box=I.rect();
      y.drawImage(stage,-box.vx0,-box.vy0);
      const a=f._hero;
      if(a?.mill?.grip===1&&Math.max(...a.contact)>.00001)throw Error('掌心离柄 '+n);
      if(n===599&&(wheat()!==start[0]-2||flour()!==start[1]+2))throw Error('两次粮食数不符');
      const cam=D.camera();
      points.push({n,u,v,z,yaw:f.yaw,pitch:f.pitch,t,eye:cam.eye,angle:[cam.yaw,cam.pitch,cam.fov],view:[box.vw,box.vh],
        materials:[wheat(),flour()],work:f.work?.verb,gap:a?.mill?.grip===1?Math.max(...a.contact):null});
      await window.captureRural('take-'+String(n).padStart(3,'0'),photo.toDataURL('image/jpeg',.96).split(',')[1]);
      if(n%12===0)await new Promise(r=>setTimeout(r,0));
    }
    performance.now=actual;
    return points;
  },{mode,width,height});
  fs.writeFileSync(path.join(out,'check.json'),JSON.stringify({info,film},null,2));
  return {info,frames:film.length,first:film[0],last:film.at(-1)};
};
