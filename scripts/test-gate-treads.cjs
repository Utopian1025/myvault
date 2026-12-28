// 同一时刻、同一姿势，门两侧的踏面和真实眼位要一一对应。保留脚下 0.25 格的实心碰撞。
// node scripts/test-gate-treads.cjs 输出目录 [all|forest,lake,metro] [summer|winter] [--measure]
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,list='all',season='summer']=process.argv.slice(2);
const measure=process.argv.includes('--measure');
fs.mkdirSync(folder,{recursive:true});
async function gate(page){
  const ids=await page.evaluate(season=>{
    const P=PP,I=P.isle,D=I.fpDebug;
    P.G.save.flags.journalWelcome=1;
    Object.assign(P.G.save.settings,{fpFov:78,fpDist:0,fpSpeed:1,fpQ:'fine',fpHands:true,fpMouse:false,fpKeysHide:true,seasonFix:season,
      sound:false,quiet:true,ambient:false,weather:season==='winter'?'snow':'clear'});
    P.season=()=>season;
    P.setView('isle');I.sync();I.fpStart();D.rebuild();
    const f=I.fpState(),v=I.fpDebug;
    window.takeGate=(key)=>{
      const id=key==='home'?null:key;
      if(I.dest()!==id)I.travel(id);
      if((I.dest()||null)!==id)throw Error('到达失败 '+key);
      D.nav();
      const p=D.portalFrame(id),positions=[],poses=[],feet=[];
      let blocked=0,invalid=0,highStep=0,highest=0;
      // 轴上两侧验证开口，沿来路额外向外走一米半，检验是否多出陡阶。
      const location=(d,s)=>{
        const u=p.u+p.nx*d-p.ny*s,w=p.v+p.ny*d+p.nx*s;
        const z=D.surf(u,w,p.z+2.1).z;
        return {u,v:w,z,lv:1};
      };
      for(const s of [-.90,-.874,-.762,-.701,-.36,-.12,0,.12,.36,.701,.762,.874,.90]){
        let last=null;
        for(let k=-61;k<=11;k++){
          const a=location(k*.024,s);
          if(!Number.isFinite(a.z)){invalid++;continue;}
          if(last!=null)highest=Math.max(highest,Math.abs(a.z-last));
          if(last!=null&&Math.abs(a.z-last)>1.001)highStep++;
          last=a.z;
          if(D.bodyHits(a.u,a.v,a.z,7.8))blocked++;
          if(k>=-11)positions.push([s,k,a.z-p.z]);
        }
      }
      f.keys.clear();
      const base=Math.atan2(p.ny,p.nx);
      for(const s of [-.721,-.254,0,.254,.721])for(const t of [-.164,0,.189]){
        const q=location(-.005,s);
        for(const [j,turn] of [0,Math.PI].entries()){
          f.last=41771;
          Object.assign(f.q,q);
          Object.assign(f,{yaw:base+turn+t,pitch:-.144,air:false,vz:0,swim:false,under:false,auto:null,pose:null,camZ:null,
            crouch:false,crouchT:false,eyeH:null,bob:0,land:0,fade:0,orbit:null,_hero:null,_cam:null,_camT:null,bankAim:null});
          const cam=D.camera(),a=f._hero;
          if(f._herr||!cam?.eye||!a?.eyeWorld)throw Error(f._herr||'双眼未绑定 '+JSON.stringify(cam));
          const err=Math.hypot(...a.eyeWorld.map((c,k)=>c-cam.eye[k]));
          const relative=cam.eye[2]-p.z;
          poses.push({s,t,j,err,relative,raw:a.eyeWorld[2]-q.z,origin:a.frame.origin});
          feet.push(q.z-p.z);
        }
      }
      return {id:key,p,positions,poses,feet,blocked,invalid,highStep,highest};
    };
    return P.DEST.LIST;
  },season);
  const rows=[],issues=[];
  const save=()=>fs.writeFileSync(path.join(folder,'treads.json'),JSON.stringify({season,rows,issues},null,2));
  for(const id of ['home',...(list==='all'?ids:list.split(','))]){
    const row=await page.evaluate(k=>takeGate(k),id);rows.push(row);
    const base=rows[0],step=Math.max(...row.positions.map(([s,k,d])=>Math.abs(d-base.positions.find(x=>x[0]===0)[2])));
    const body=Math.max(...row.poses.map(p=>p.err));
    const eye=Math.max(...row.poses.map(p=>Math.abs(p.relative-base.poses.find(q=>q.s===-p.s&&q.t===p.t&&q.j!==p.j).relative)));
    Object.assign(row,{step,body,eye});
    if(row.invalid||row.highStep||row.blocked||step>1e-5||body>.001||eye>.001)issues.push(id);
    console.log(id,...[row.p.z,row.positions[0][2],step,body,eye,row.highest,row.blocked,row.invalid].map(x=>+x.toFixed(5)));
    save();
  }
  if(!measure)assert.deepEqual(issues,[]);
  return {count:rows.length,issues};
}
runPlaytest(gate,{nativeGPU:false,setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1;});
