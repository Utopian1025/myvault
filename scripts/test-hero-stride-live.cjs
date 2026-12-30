// node scripts/test-hero-stride-live.cjs OUT [--speed=1] [--fov=76] [--species=hedgehog] [--long|--trunk] [--audit]
// 隐藏验收窗里控制新建角色，记录实际呈现时钟、画面、支撑靴跟与双眼。没有系统键盘或指针监听。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {nativeWorld}=require('./playtest-world-native.cjs');
const out=path.resolve(process.argv[2]),opt=(k,d)=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1]||d;
const longer=process.argv.includes('--long'),trunk=process.argv.includes('--trunk');
const speed=+opt('speed',1),fov=+opt('fov',76),species=opt('species','hedgehog');
const dir=path.join(out,'frames');fs.mkdirSync(dir,{recursive:true});
function configure({settings:s,pets}){
  Object.assign(s,{fpSpeed:speed,fpFov:fov,fpDist:8,fpKeysHide:false,fpMouse:false});
  Object.assign(pets[0],{species,coat:null});
  const gate={u:13.07,v:24,z:-33.5,lv:0};
  s.worldPoint={rev:1,actor:'rider',dest:null,...gate,swim:false,crouch:false,yaw:Math.PI,pitch:-.129,safe:gate,t:Date.now(),
    depth:{rev:2,id:'wind',u:42.8756,v:79.3553,z:-504.6758,yaw:-6.2191,pitch:.0152}};
  if(trunk)Object.assign(s.worldPoint.depth,{u:67.90672025870695,v:80.96162665503293,z:-490.7006960854436});
}
function capture(geometry){
  const I=PP.isle,paint=I.renderFront,stage=document.getElementById('stage'),c=document.createElement('canvas'),rows=[];
  const k=c.getContext('2d',{alpha:false}),K=2.83/1.155,{cos,sin}=Math;
  let last=-Infinity;
  window.probe={rows,key:'idle'};
  I.renderFront=function(ctx){
    const ret=paint.apply(this,arguments),at=performance.now(),f=I.fpState(),a=f?._hero,F=a?.frame;
    if(ctx.canvas!==stage||at-last<18||rows.length>380||!F||!f.stride)return ret;
    const L=I.rect(),scale=stage.width/PP.G.W;
    if(!c.dataset.fixed){c.width=Math.min(730,Math.round(L.vw*scale));c.height=Math.round(c.width*L.vh/L.vw);c.dataset.fixed='x';}
    k.drawImage(stage,L.vx0*scale,L.vy0*scale,L.vw*scale,L.vh*scale,0,0,c.width,c.height);
    last=at;
    const g=f.stride,[x,y,z]=F.origin,s=F.rig.style.scale,u=cos(F.yaw)*s/K,v=sin(F.yaw)*s/K;
    const feet=['L','R'].map((tag,i)=>{
      const B=F.rig.bones['boot'+tag],O=B[0],E=B[1],U=O[0]+.579*E[0],V=O[1]+.579*E[1];
      return {toe:[x+u*U-v*V,y+v*U+u*V],ground:g.plant[i]?.load,slot:g.plant[i]?.n,ankle:F.ankles[i],knee:F.knees[i],wrist:F.wrists[i],point:O,axis:E};
    });
    const cam=f._cam,shot=cam&&{eye:cam.eye.slice(),yaw:cam.yaw,pitch:cam.pitch,arm:cam.third};
    const lens=shot&&PP.DEPTH_LAND?.level(f.depth.index);
    if(lens&&shot.arm){
      const [u,v,z]=shot.eye;
      shot.blocked=PP.DEPTH_WALK.hits(lens,u,v,z-.267,.561,.182);
      shot.headGap=Math.hypot(u-a.eyeWorld[0],v-a.eyeWorld[1],(z-a.eyeWorld[2])/K);
      if(geometry){
        // 从正式蒙皮的头部、衣物、跟脚和尾巴取顶点。在镜头前作分隔平面，
        // 验证最近的一点仍在可看的一侧。只读网格，不往场景重复画一个角色。
        const cx=cos(shot.yaw)*cos(shot.pitch),cy=sin(shot.yaw)*cos(shot.pitch),cz=sin(shot.pitch)/K;
        let gap=Infinity,n=0;
        PP.FOLK_BODY.putHero({capturePet(t,p){
          for(let i=0;i<t.P.length;i+=3){
            gap=Math.min(gap,cx*(p[i]-u)+cy*(p[i+1]-v)+cz*(p[i+2]-z));
            n++;
          }
          return true;
        }},f.p,F,false);
        shot.bodyGap=gap;shot.vertices=n;
      }
    }
    rows.push({at,shot,section:probe.key,keys:[...f.keys],a:f.p.action,q:[f.q.u,f.q.v,f.q.z],yaw:f.yaw,eye:a.eyeWorld,anim:F.anim,feet,lock:g.lock,load:g.weight,
      cy:g.cy,run:g.run,step:g.stamp,driven:!!F.move.travel,view:PP.G.save.settings.fpDist,rest:!!F.move.stepPlan?.rest,
      img:c.toDataURL('image/jpeg',.947).split(',')[1]});
    return ret;
  };
  probe.stop=()=>{I.renderFront=paint;return rows.map(({img,...r})=>r);};
}
async function play(page){
  let first=true;
  page.on('pageerror',e=>{if(first){console.log(e.stack);first=false;}});
  page.on('console',m=>{if(m.type()==='error'&&first){console.log(m.text().slice(0,222));first=false;}});
  const wait=t=>page.waitForTimeout(t),mark=key=>page.evaluate(key=>probe.key=key,key);
  assert(await page.evaluate(()=>PP.JOURNEY.enter()));
  await page.waitForFunction(()=>{const f=PP.isle.fpState();return f?.stride&&f.depth&&!f.depth.pending&&!document.hidden;},null,{timeout:39000})
    .catch(async e=>{console.log(await page.evaluate(()=>{const f=PP.isle.fpState();return [f?.q,f?.depth?.index,!!f?.stride,f?.depth?.pending,document.hidden,PP.G.isle];}));throw e;});
  console.log('ready',await page.evaluate(()=>{const f=PP.isle.fpState();return [f.q,f.depth.index,PP.G.save.settings.fpDist];}));
  await wait(522);await page.evaluate(capture,trunk);await wait(172);
  const down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
  if(trunk){
    const reach=async(side,bound)=>page.waitForFunction(({side,bound})=>side*(PP.isle.fpState().q.v-bound)>=0,{side,bound},{timeout:4700});
    await mark('right');await down('d');await wait(600);await down('ShiftRight');
    await reach(1,91.28);await up('d');await down('a');await mark('left');
    await reach(-1,86.16);await up('a');await up('ShiftRight');await mark('rest');await wait(1060);
  }else{
    await mark('walk');await down('w');await wait(901);
    await mark('sprint');await down('ShiftLeft');await wait(1066);await up('ShiftLeft');await up('w');
    await mark('brake');await wait(520);
    await mark('right');await down('d');await wait(600);await down('ShiftRight');await wait(445);
    await mark('left');await up('d');await down('a');await wait(628);await up('a');await up('ShiftRight');
    await mark('brakeSide');await wait(435);
    await mark('diagonal');await down('d');await down('w');await wait(481);await up('d');
    await mark('view');await page.keyboard.press('v');await wait(480);await page.keyboard.press('v');await wait(451);
    await mark('back');await up('w');await down('s');await wait(529);await up('s');
    await mark('rest');await wait(513);
    if(longer){
      await page.keyboard.press('v');await wait(372);
      await mark('return');await down('s');await wait(Math.min(2552,4935/speed));await up('s');
      await mark('settle');await wait(504);
      await mark('short');await down('w');await wait(130);await up('w');await wait(378);
      await mark('again');await down('w');await wait(793);await up('w');
      await mark('rest');await wait(478);
    }
  }
  const frames=await page.evaluate(()=>probe.stop());
  for(let i=0;i<frames.length;i+=14){
    const images=await page.evaluate(i=>probe.rows.slice(i,i+14).map(f=>f.img),i);
    for(const [j,img]of images.entries()){
      const name=String(i+j).padStart(4,'0')+'.jpg';frames[i+j].name=name;
      fs.writeFileSync(path.join(dir,name),Buffer.from(img,'base64'));
    }
  }
  fs.writeFileSync(path.join(out,'timeline.json'),JSON.stringify(frames));
  const stats={frames:frames.length,species,speed,fov,counts:{},views:[...new Set(frames.map(r=>r.view))],locked:0,same:0,slip:0,worst:null};
  for(const [i,f]of frames.entries()){
    const prev=frames[i-1],b=stats.counts[f.section]||={n:0,move:0,d:0,run:0,pairs:0};
    b.n++;
    if(!prev)continue;
    const d=Math.hypot(f.q[0]-prev.q[0],f.q[1]-prev.q[1]);
    b.move+=+(d>.003);b.d+=d;b.run+=+(f.run>.6);
    if(d>.003&&(f.lock||!f.driven))stats.locked++;
    if(!f.rest&&!prev.rest&&f.load>.85&&prev.load>.85){
      for(const [j,x]of f.feet.entries()){
        const y=prev.feet[j];if(!x.ground||!y.ground||x.slot!==y.slot)continue;
        const slip=Math.hypot(x.toe[0]-y.toe[0],x.toe[1]-y.toe[1]);stats.same++;b.pairs++;
        if(slip>stats.slip){stats.slip=slip;stats.worst=[f.section,i,j];}
      }
    }
  }
  if(trunk){
    const metric=stats.camera={vertices:0,body:Infinity,frames:0,first:0,contact:0,pitch:0,jump:0,gap:Infinity,boom:Infinity};
    frames.forEach(({shot:s},j)=>{
      if(!s)return;
      metric.frames++;
      if(!s.arm)metric.first++;
      if(s.blocked)metric.contact++;
      metric.vertices+=s.vertices||0;metric.body=Math.min(metric.body,s.bodyGap??Infinity);
      metric.gap=Math.min(metric.gap,s.headGap??Infinity);metric.boom=Math.min(metric.boom,s.arm);
      const a=frames[j-1]?.shot;
      if(a){
        const advance=Math.hypot(a.eye[0]-s.eye[0],a.eye[1]-s.eye[1],(a.eye[2]-s.eye[2])*1.155/2.83);
        const deg=180*Math.abs(s.pitch-a.pitch)/Math.PI;
        if(deg>metric.pitch){metric.pitch=deg;metric.pAt=j;}
        if(advance>metric.jump){metric.jump=advance;metric.jAt=j;}
      }
    });
  }
  fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(stats,null,2));console.log(JSON.stringify(stats));
  if(!process.argv.includes('--audit')){
    if(trunk){
      const m=stats.camera;
      assert(m.frames>=30&&stats.counts.right.move>=6&&stats.counts.left.move>=4);
      assert(!m.contact&&!m.first&&m.gap>1.29&&m.boom>=1.438);
      assert(m.vertices>m.frames*100&&m.body>.12,'有角色模型穿过镜头');
      assert(m.pitch<15&&m.jump<2.6);
      const final=frames.at(-1).shot;
      assert(final.arm>7.98&&Math.abs(final.pitch-(.0152*.836-.219))<.001,'离开树侧要恢复最初距离与角度');
      assert(!stats.locked&&stats.slip<.039);
      return;
    }
    assert(frames.length>55&&stats.same>10&&stats.locked===0&&stats.views.length>1);
    for(const k of ['walk','sprint','left','right','back'])assert(stats.counts[k].move>=3,k+' 没有拿到实际行进');
    if(longer)for(const k of ['short','return','again'])assert(stats.counts[k].move>0,'短按停步、退走或再起步未采到');
    assert(stats.counts.sprint.run>2,'没有进入跑步姿态');
    assert(stats.slip<.039,'实际支撑期间单帧滑动');
  }
}
nativeWorld(play,out,{width:690,height:690,configure}).catch(e=>{console.error(e.stack);process.exitCode=1;});
