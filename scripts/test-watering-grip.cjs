// node scripts/test-watering-grip.cjs 证据目录 all 48
// 一般提壶、窗前花盆、集露屋。独立检查杯具检测器不覆盖的壶底、提把、袖和水流终点。
// 窗前测试五种站距，站位与盆在角色局部空间做等距平移。碰撞另由实景脚本验证。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,scope='cat,crab,polarbear,chick',steps='24']=process.argv.slice(2);
assert(out);
const N=Number(steps);assert(N>=16&&Number.isInteger(N));
fs.mkdirSync(out,{recursive:true});
const R=require('./inspect-traveler.cjs')(),{P,load,pet,step}=R;
for(const m of ['fort_city','botany','ravine','dewHouse'])load(m);
const {crossing}=require('./vessel-crossings.cjs'),{surface,fingers}=require('./contact-surface.cjs');
const {TRAVEL_KIT:T,DEW_HOUSE:H,EQUIPMENT:E}=P;
const K=2.83/1.155;
const pets=new Map();
function companion(id){
  if(!pets.has(id))pets.set(id,pet(id));
  return pets.get(id);
}
function shot(id,mode,u,dist=1.85,still=false){
  const p=companion(id),dew=mode==='dew',flower=mode==='flower',stand=dew?T.dewStand(p,'bedside'):{u:13.7,v:24.94,yaw:Math.PI/2,pitch:-.762};
  const q={u:stand.u,v:stand.v,z:dew?-18:.75,lv:dew?0:1};
  const target=dew?H.targets.bedside:[q.u,q.v+dist,q.z+1.873];
  const work=dew?{k:'dew',key:'bedside',verb:'water',tool:'water',target,still}:flower?{k:'flower',i:1,seed:'carrot',verb:'water',site:{u:target[0],v:target[1]},origin:[q.u,q.v,q.z],target,id:null,still}:null;
  const fp={p,q,yaw:stand.yaw,pitch:flower?Math.atan2(1.873-P.PROTAGONIST.eyeLevel(p),dist*K):stand.pitch,work},dur=dew?1.661:flower?1.864:1.44;
  if(flower)fp.bankAim={id:null,pot:1,u:q.u,v:q.v,x:target[0],y:target[1],z:target[2],yaw:fp.yaw,pitch:fp.pitch};
  const {a,r}=step(id,'water',u*dur,u,fp,{snap:true,pose:{dur,el:u*dur,action:'water',kind:flower?'use':'water'}});
  const f=a.frame,skin=P.FOLK_BODY.clothPose(f),o=a.objects.find(o=>o.key==='can');
  const head=T.pt(o.transform,T.nozzle).map((v,i)=>v-o.transform.p[i]),lip=E.world(f,E.plus(o.at,E.times([head[2],head[0],head[1]],o.scale)));
  return {a,r,o,f,skin,target,lip,fp};
}

const ids=scope==='all'?Object.keys(P.SPECIES):scope.split(',');
const report={ids,steps:N,frames:0,pairs:0,drops:0,contact:0,hands:0,fail:{},sites:{},maximum:{},passed:false};
const keep=(label,number,ok,id,details)=>{
  const v=report.maximum;
  if(Number.isFinite(number)&&!(number<=v[label]?.value))v[label]={value:number,id};
  if(!ok){
    const f=report.fail[label]??={count:0,first:id,details,peak:number};
    f.count++;f.peak=Math.max(f.peak,number);
  }
};
for(const mode of ['water','dew','flower']){
  const site=report.sites[mode]={frames:0,drops:0,touch:0,angles:[],views:0,offscreen:0};
  for(const id of ids)for(const dist of mode==='flower'?[1.141,1.82,2.238,2.741,3.261]:[1.82]){
    const tag=id+'/'+mode+'/'+dist;
    const cnt=mode==='flower'&&dist!==1.82?Math.max(16,Math.floor(N*.52)):N;
    let touch=0,maxAngle=0,best=Infinity;
    for(let i=0;i<=cnt;i++){
      const u=i/cnt,label=tag+'/'+i;
      const {a,r,o,f,skin,target,lip,fp}=shot(id,mode,u,dist,mode==='flower'&&dist===2.238);
      assert(o?.key==='can'&&lip.every(Number.isFinite),label);
      const hit=crossing(skin,o,false,false),S=f.rig.style.scale;
      report.frames++;site.frames++;
      for(const [k,v] of Object.entries(hit))keep('交面'+k,v.count,false,label,v.where);
      const thumb=fingers(skin,1,surface(o)),grip=Math.max(thumb.thumb,thumb.digits)/S;
      keep('右手指腹',grip,grip<.021,label);
      const error=R.near(f.fore[1],o.at);
      keep('提柄脱手',error,error<.00001,label);
      report.hands++;
      if(mode==='water'){
        const p=fingers(skin,0,surface(o)),gap=p.hand/S;
        keep('左掌托底',gap,gap<.021,label);report.hands++;
      }
      if(i===0||i===Math.floor(cnt*.5)||i===cnt){
        R.pair(a,i===0&&dist===1.82);report.pairs++;
      }
      const angle=Math.acos(Math.min(1,o.transform.r[4]))*180/Math.PI;
      maxAngle=Math.max(angle,maxAngle);
      if(u>.443&&u<.597){
        for(const [w,h] of [[1080,648],[736,736],[1120,630]]){
          const proj=R.project(a,lip,w,h,1.36,a.gaze||fp);
          const pad=Math.min(proj.u,proj.v,1-proj.u,1-proj.v);
          site.views++;if(!proj.seen)site.offscreen++;
          keep('喷头超出画面',-pad,proj.seen,label+'/'+w+'x'+h,proj);
        }
      }
      const base=mode==='dew'?target[2]-.203:mode==='flower'?target[2]-.031:fp.q.z+.012;
      for(const drop of a.objects){
        if(drop.key!=='drop')continue;
        const p=E.world(f,drop.at),r=Math.hypot(p[0]-target[0],p[1]-target[1]);
        const above=p[2]-base,gap=p[2]-lip[2];
        report.drops++;site.drops++;best=Math.min(best,above);
        keep('水滴过低',-above,above>-.004,label,p);
        keep('喷头上方',gap,gap<.024,label,p);
        if(above<.077*drop.scale+.034){
          const ok=mode==='water'||(mode==='flower'?r<.617:Math.abs(p[0]-target[0])<.595&&Math.abs(p[1]-target[1])<.352);
          keep('盆外着水',mode==='water'?0:r,ok,label,{p,target});touch++;site.touch++;
        }
      }
    }
    site.angles.push(maxAngle);
    keep('水未到地',best,touch>0,tag);
    keep('提壶角度',maxAngle,maxAngle>18&&maxAngle<68,tag);report.contact+=touch;
  }
  site.angles=[Math.min(...site.angles),Math.max(...site.angles)];
  console.log(mode,JSON.stringify(site));
}
report.passed=!Object.keys(report.fail).length;
fs.writeFileSync(path.join(out,'watering.json'),JSON.stringify(report,null,2)+'\n');
console.log({frames:report.frames,paired:report.pairs,hands:report.hands,fail:report.fail});
if(!report.passed)process.exitCode=1;
