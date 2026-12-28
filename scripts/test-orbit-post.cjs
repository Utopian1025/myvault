// 在实地观察点手动绕一周。使用岛上原始体素和主角的真实骨架，不渲染，检查避障视角有无跳变。
// node scripts/test-orbit-post.cjs 输出目录 [all|sea,lake] [--wide] [--fast] [--measure]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,list='all',...args]=process.argv.slice(2);
const fixtures=[
  ["sea",4.587109,26.2670394,30.3341786,1.25,2.7013681,-0.3487196],
  ["beach",4.81201,22.7870001,34.1960064,3.25,0.4049642,-0.3147421],
  ["lake",4.67,25.4399102,30.7669574,1.5,2.5215153,-0.3101225],
  ["mountain",5.010173,23.9342286,32.7227157,5.75,2.9835731,-0.3315385],
  ["snow",4.67,20.6127648,33.9854342,2,0.1082035,-0.3189615],
  ["antarctic",4.312565,22.2677543,31.1719484,1.5,-3.101299,-0.2810805],
  ["academy",4.668173,32.1312926,28.328153,1.25,1.6874669,-0.2874331],
  ["forest",4.611064,23.5,40,0,-Math.PI/2,-.4899836]
];
const opts={wide:args.includes('--wide'),fast:args.includes('--fast'),twice:args.includes('--both'),reverse:args.includes('--reverse')};
fs.mkdirSync(folder,{recursive:true});
async function run(page){
  await page.evaluate(()=>{
    const P=PP,I=P.isle,D=I.fpDebug;
    Object.assign(P.G.save.settings,{fpFov:78,fpDist:0,fpSpeed:1,fpQ:'fine',fpHands:true,fpMouse:false,fpKeysHide:true,
      sound:false,quiet:true,ambient:false,weather:'clear',seasonFix:'summer'});
    P.season=()=>'summer';
    P.setView('isle');I.sync();I.fpStart();D.rebuild();
    const f=I.fpState();
    window.orbitCase=([id,R,u,v,z,yaw,pitch],{fast,wide,reverse})=>{
      if(I.dest()!==id)I.travel(id);
      if(I.dest()!==id)throw Error('没有到达 '+id);
      D.nav();
      if(id==='forest'){({u,v,yaw}=PP.DEST.spawn(id));z=PP.DEST.surfZ(id,u,v);}
      const high=wide,zoom=wide?22:R,world=2.83/1.155;
      Object.assign(P.G.save.settings,{fpDist:R,worldHigh:high,worldZoom:zoom});
      f.keys.clear();Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw,pitch,air:false,vz:0,swim:false,under:false,auto:null,pose:null,camZ:null,crouch:false,crouchT:false,
        eyeH:null,bob:0,land:0,fade:0,orbit:null,_hero:null,_cam:null,_camT:null,bankAim:null,boom:+high,camD:zoom,
        wallView:null,shoulder:null,mapGoal:null});
      if(D.bodyHits(u,v,z,7.8))throw Error('站位改变 '+id);
      const frames=[];
      const start=fast?-54:-197,finish=-start;
      const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/world);
      let prev=null,jump=0,at=null,first=0,hits=0,swing=0;
      const startTime=performance.now();
      for(let j=start;j<=finish;j++){
        const i=reverse?-j:j;
        f.last=36596.667+(j+6)*1000/30;
        f.orbit={yaw:yaw-Math.PI+.016*i,pitch:.036};
        const c=D.camera(),a=f._hero,eye=c.eye;
        if(f._herr||!a?.eyeWorld||!eye?.every(Number.isFinite))throw Error(f._herr||'镜头异常 '+id);
        const hit=+D.bodyHits(eye[0],eye[1],eye[2]-.113,.236);
        first+=+!c.third;hits+=hit;
        const diff=prev?length(eye,prev.eye):0;
        if(diff>jump){jump=diff;at=i;}
        swing=Math.max(swing,prev?Math.abs(c.pitch-prev.pitch):0);
        const item={i,eye,hit,jump:diff,k:c.third,yaw:c.yaw,pitch:c.pitch};
        frames.push(item);prev=item;
      }
      const ms=performance.now()-startTime;
      return {id,R,u,v,z,yaw,pitch,kind:f.p.d.species,zoom,high,reverse,count:frames.length,first,hits,jump,swing,at,ms,frames};
    };
  });
  const out=[];
  for(const row of fixtures){
    if(list!=='all'&&!list.split(',').includes(row[0]))continue;
    for(const reverse of opts.twice?[false,true]:[opts.reverse]){
      const sample=await page.evaluate(([r,o])=>orbitCase(r,o),[row,{...opts,reverse}]);
      const {frames,...stats}=sample;
      fs.writeFileSync(path.join(folder,row[0]+(reverse?'-back':'')+'.json'),JSON.stringify(sample));
      out.push(stats);
      console.log([stats.id,reverse?'反':'正',stats.kind,stats.count,'碰',stats.hits,'退',stats.first,'最大',stats.jump.toFixed(4),'位置',stats.at,'转',stats.swing.toFixed(4),stats.ms.toFixed(1)].join(' '));
    }
  }
  fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(out,null,1));
  assert(out.length);
  if(!args.includes('--measure'))for(const q of out){
    assert.equal(q.hits+q.first,0,q.id+' 贴墙或切回双眼');
    assert(q.jump<(q.high?1.6:.485),q.id+' 跳变 '+q.jump);
  }
}
runPlaytest(run,{nativeGPU:false,setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1;});
