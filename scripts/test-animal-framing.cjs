// node scripts/test-animal-framing.cjs [all|metro,forest] [cat|cat,fox,turtle|all] [--motion-all]
// 对正式地形上的观察点和角色三角面做离线视线检查。地图与显卡命中另见 test-resident-atlas.cjs。
'use strict';
const assert=require('node:assert/strict');
require('node:os').setPriority(16);
const project=require('./animal-sight.cjs');
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const name of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+name);
load('art/walkableRooms');load('js/homeGrid');load('js/bankGuide');
const rig=require('./shared-pose-fixture.cjs')();
P.PROTAGONIST=rig.A;P.HOME_PETS=rig.P.HOME_PETS;P.SPECIES=rig.P.SPECIES;
P.ui={toast(){}};
load('js/island',src=>src.replace('  PP.isle = {',`  PP.framingQA={
  prepare(id,mesh){
    S().dest=id;
    const b=voxStart(mesh,id);fillVox(b,null);vox=routeVox=b.V;navC=navB=null;
    fp={q:{lv:1},keys:new Set(),p:{}};nav();
  },
  arrive(from,p,pk,high,dist){
    Object.assign(S(),{fpDist:dist,worldHigh:high,reduceMotion:true});
    fp={p,q:{...from,z:PP.DEST.surfZ(destId(),from.u,from.v),lv:1},keys:new Set(),camD:dist,last:1};
    watchWalk(pk);
    if(fp.auto?.animal===pk){
      const {u,v}=fp.auto.pts.at(-1);
      const floor=PP.DEST.surfZ(destId(),u,v),g=surf(u,v,floor+stepAt(u,v));
      fp.q={u,v,z:Number.isFinite(g.z)?g.z:floor,lv:1};fp.auto=null;faceAnimal(pk);
    }
    if(!fp.bankAim)throw Error('观察点没有到达 '+destId()+' '+pk);
    return fp;
  },
  take(hero){
    fp._hero=hero;hero.lookInput=fp.pitch;
    const c=fpCam(),{eye:e}=c;
    return {...c,solid:bodyHits(e[0],e[1],e[2]-.113,.236),z:surfTop(...e)};
  },
  frame(dt=16){fp.last+=dt;fp._cam=null;}
}; PP.isle = {`));
const D=P.DEST,T=P.framingQA;
const scenes=process.argv[2]&&process.argv[2]!=='all'?process.argv[2].split(','):D.LIST;
const species=process.argv[3]==='all'?Object.keys(rig.P.PET3DM.SP).filter(k=>P.SPECIES[k]?.coats):(process.argv[3]||'cat').split(',');
const cases=[],round=x=>+x.toFixed(3);
let movement=0,maxJump=0,maxStep=0,turns=0;
for(const id of scenes){
  T.prepare(id,D.build(id,{season:'summer',snow:false,furn:[],finishes:{},deco:[]}));
  const animals=D.wildPositions(id);
  for(const who of species)for(const high of [false,true]){
    let from=D.spawn(id);
    const p=rig.pet(who);
    for(const subject of animals){
      const f=T.arrive(from,p,subject.pk,high,high?14:7);
      const stand=()=>rig.step(who,'idle',.3,.51,{p,q:f.q,yaw:f.yaw,pitch:f.pitch},{id}).a;
      const hero=stand();
      const c=T.take(hero),{x,y,z}=f.bankAim;
      const frame=c.third?project(rig.P,f,c):{};
      const row={id,who,name:subject.species,high,at:[f.q.u,f.q.v,f.q.z].map(round),target:[x,y,z].map(round),
        third:round(c.third),eye:c.eye.map(round),solid:c.solid,under:c.z+.74>c.eye[2],...frame};
      row.ok=!!(c.third&&!row.solid&&!row.under&&frame.triangles&&!frame.covered&&frame.gap>.024);
      T.frame();
      const again=T.take(hero);
      assert(Math.hypot(...again.eye.map((x,i)=>x-c.eye[i]))<1e-4,'持续观察时镜头跳动 '+JSON.stringify([row,again.eye]));
      if(who===species[0]||process.argv.includes('--motion-all')){
        // 另造一个可重复的横向小步。原始镜位先验完，再检查减少动作、平滑跟随与环看解锁。
        const positions=D.wildPositions,aim=f.bankAim,previousX=aim.x;
        try{
          D.wildPositions=key=>positions(key).map(a=>a.pk===subject.pk?{...a,u:a.u+.26}:a);
          T.frame();T.take(hero);
          assert.equal(aim.x,previousX,'减少动作时镜头仍在追随');
          P.G.save.settings.reduceMotion=false;
          T.frame();T.take(hero);T.frame(48);
          const moved=T.take(hero);
          assert(aim.x>previousX&&aim.x<previousX+.26,'横移没有平滑跟随');
          assert(Math.hypot(...moved.eye.map((x,i)=>x-c.eye[i]))<1e-4,'动物走一步就换了肩侧');
          const saved={...aim};
          f.orbit={yaw:moved.yaw+.01,pitch:moved.pitch};T.frame();
          let prev=T.take(hero);
          assert.equal(f.bankAim,null,'玩家环看时仍有自动瞄准');
          if(!high){
            const shift=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])*1.155/2.83);
            maxJump=Math.max(maxJump,shift(prev.eye,moved.eye));turns++;
            for(let i=0;i<18;i++){
              T.frame(16);const curr=T.take(hero);
              assert(curr.third&&!curr.solid&&!curr.under,'回肩碰撞 '+id+' '+subject.species);
              const d=shift(curr.eye,prev.eye);
              if(d>1.35)console.log('TURN',id,who,subject.species,i,d);
              maxStep=Math.max(maxStep,d);prev=curr;
            }
            assert.equal(f.watchOrigin,null,'退肩没有结束');
          }
          f.orbit=null;f.bankAim=saved;movement++;
        }finally{D.wildPositions=positions;P.G.save.settings.reduceMotion=true;}
      }
      T.frame();const aimed=T.take(hero);
      f.yaw+=.01;T.frame();const turned=T.take(stand());
      assert.equal(f.bankAim,null,'玩家转头后瞄准没有解除');
      if(aimed.third&&turned.third&&f.watchOrigin){
        assert(Math.cos(turned.yaw-aimed.yaw-.01)>.99999,'退出构图时抢走水平转动');
        assert(Math.abs(turned.pitch-aimed.pitch)<.015,'退出俯瞰时重复施加俯角');
      }
      if(!row.ok||process.argv.includes('--details'))console.log(row.ok?'VIEW':'ISSUE',JSON.stringify(row));
      cases.push(row);from=f.q;
    }
  }
}
const summary={scenes:scenes.length,species:species.length,views:cases.length,movement,turns,maxJump,maxStep,errors:cases.filter(x=>!x.ok).length,
  fallback:cases.filter(x=>!x.third).length,covered:cases.filter(x=>x.covered).length,
  solids:cases.filter(x=>x.solid||x.under).length,minGap:Math.min(...cases.map(x=>x.gap??Infinity)),
  triangles:cases.reduce((n,c)=>n+(c.triangles||0),0)};
console.log('SUMMARY',JSON.stringify(summary));
assert(cases.length&&!summary.errors,'肩后动物构图未通过');
assert(maxJump<.01&&maxStep<1.35,'手动环看突跳');
