// 实际游戏的环廊，靠内、靠外和嵌线处向各方向转头。验收用真实碰撞网格和相机眼位。
// node scripts/test-gallery-eyes.cjs out [cat,duck,...] [环周细分数]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs'),path=require('node:path'),fs=require('node:fs');
const [out,species='cat',count='64']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const report=await page.evaluate(({species,N})=>{
    const P=PP,I=P.isle,D=I.fpDebug,F=P.FORT,S=P.G.save.settings;
    S.fpDist=0;S.fpFull=true;S.fpMouse=false;S.fpHands=true;S.worldHigh=false;
    P.setView('isle');I.sync();I.fpStart();
    D.rebuild();const f=I.fpState(); f.keys.clear();
    const result={samples:0,hit:0,near:0,adjusted:0,levels:[0,0,0,0],bad:[],nearby:[]};
    const blocked=(x,y,h)=>D.slice(x-.01,y-.01,x+.06,y+.06,h)[0]==='#';
    for(const who of species){
      f.p.d.species=who;
      const sample=(q,yaw,pitch)=>{
        Object.assign(f.q,q);
        Object.assign(f,{yaw,pitch,air:false,orbit:null,swim:false,camZ:null,camD:0,eyeH:null,_hero:null,_cam:null,_camT:null,lookInput:pitch});
        const cam=D.camera(),eye=cam.eye;
        if(!eye.every(Number.isFinite)||cam.third)throw Error('第一视角异常 '+who);
        const real=f._hero.eyeWorld;
        const retracted=Math.hypot(real[0]-eye[0],real[1]-eye[1],real[2]-eye[2]);
        result.samples++;result.levels[q.lv]++;
        if(retracted>.0001)result.adjusted++;
        // 近裁剪面前沿的中心及左右眼宽。不把看见近处的墙等同于穿入实体。
        const c=Math.cos(yaw),s=Math.sin(yaw);
        const inWall=blocked(...eye),near=[0,.071,-.071].some(x=>blocked(eye[0]+c*.113-s*x,eye[1]+s*.113+c*x,eye[2]+Math.tan(pitch)*.283));
        if(inWall||near){
          const item={who,q,yaw,pitch,eye,real,near,inWall};
          if(inWall){result.hit++;if(result.bad.length<192)result.bad.push(item);}
          if(near){result.near++;if(result.nearby.length<160)result.nearby.push(item);}
        }
      };
      for(let lv=1;lv<=3;lv++){
        const {radius,edge}=F.galleryPlan(lv);
        for(let i=0;i<N;i++){
          const a=2*Math.PI*i/N,c=Math.cos(a),s=Math.sin(a);
          const positions=[radius];
          for(const b of [8.19,edge-.29]){
            for(let r=b;Math.abs(r-b)<1.125;r+=b<9?.079:-.079){
              const u=24+c*r,v=24+s*r,z=D.surf(u,v,F.Z[lv]+.69).z;
              if(!Number.isFinite(z)||Math.abs(z-F.Z[lv])>.7||D.blocked(u,v,z))continue;
              positions.push(r);break;
            }
          }
          for(const r of positions){
            const u=24+c*r,v=24+s*r,z=D.surf(u,v,F.Z[lv]+.69).z;
            if(!Number.isFinite(z)||Math.abs(z-F.Z[lv])>.7||D.blocked(u,v,z))continue;
            const q={u,v,z,lv};
            for(let j=0;j<8;j++)sample(q,a+j*Math.PI*.25,0);
            if(r===radius)continue;
            for(const pitch of [-.497,.612])sample(q,a+(r<radius?Math.PI:0),pitch);
          }
        }
      }
    }
    return result;
  },{species:species.split(','),N:Number(count)});
  fs.writeFileSync(path.join(out,'clear.json'),JSON.stringify(report,null,2));
  const {bad,nearby,...stats}=report;
  console.log(JSON.stringify(stats));
  if(report.hit||report.near)throw Error('近裁剪面有遮挡 '+report.hit+' '+report.near);
  return stats;
},{async setup(page){await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});}}).catch(e=>{console.error(e);process.exitCode=1;});
