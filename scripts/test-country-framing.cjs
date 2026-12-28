// node scripts/test-country-framing.cjs [--dense]
// 取地图步行抵达的真实站位，按眼高重算目标。投影所有蒙皮指节，器具中心在画面内并不保证能看到手。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const R=require('./inspect-traveler.cjs')(),P=require('./load-landscapes.cjs')(R.ctx),C=P.COUNTRY3D;
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
function code(name){
  const a=src.indexOf('  function '+name+'('),b=src.indexOf('\n  }',a);
  assert(a>=0&&b>a);return src.slice(a,b+4);
}
const dense=process.argv.includes('--dense');
const st=[
 ['pasture',7132,16.148898,33.061189,'fleece'],
 ['orchard',7120,20.7,29.75,'fruit'],
 ['orchard',7121,12.8,27.45,'fruit'],
 ['orchard',7122,15.734493,30.665507,'fruit'],
 ['pasture',7130,29.042993,40.980428,'nest'],
 ['garden',7110,13.7,24.94,'pick','sunflower'],
 ['garden',7113,19.9,25.06,'pick','corn'],
 ['garden',7113,19.9,25.06,'pick','melon'],
 ['garden',7110,13.7,24.94,'pick','carrot'],
 ['orchard',7123,34.882736,33.617264,'hive'],
 ['pasture',7131,21.249875,30.076085,'milk'],
 ['pasture',7130,29.042993,40.980428,'lineNest'],
 ['garden',7117,8.77,31.87,'mixLitter'],
 ['garden',7117,8.77,31.87,'worm'],
 ['garden',7110,13.7,24.94,'layStraw'],
 ['garden',7113,19.9,25.06,'layHusk'],
 ['orchard',7120,20.7,29.75,'layStraw'],
 ['coffee',7140,13.2,34.8,'layHusk'],
 ['garden',7110,13.7,24.94,'sow']
];
let place;
const ctx=vm.createContext({PP:P,destId:()=>place,fp:null,U:{clamp:(x,a,b)=>Math.max(a,Math.min(b,x))}});
const lift=src.split('\n').find(s=>s.includes('const liftEase='));
assert(lift);
const [view,frame]=vm.runInContext(lift+'\n'+['countryView','eyeAbove','normalEye','countryFrame'].map(code).join('\n')+'\n;[countryView,countryFrame]',ctx);
const all=Object.keys(P.SPECIES);
const actors=dense?all:['chick','seal','frog','cat','tiger','penguin'].filter(s=>s in P.SPECIES);
const ns=[.276,.346,.397,.479,.541,.628,.703,.768,.804];
const summary={},views=[[652,802,50],[802,802,78],[1235,802,50],[553,802,50]];
let peak=0,worst;
for(const [id,pk,u,v,verb,crop] of st){
  place=id;
  const site=C.sites(id).find(s=>s.pk===pk);
  const placing=['mixLitter','worm','lineNest','layHusk','layStraw','sow'].includes(verb);
  const key=placing?pk+verb:crop||pk;
  const stat=summary[key]={x:1,y:1,depth:10,miss:0,total:0,edge:1};
  const record={farm:Array.from({length:6},()=>({crop,stage:3,wet:true}))};
  P.COUNTRY={state:()=>crop?record.farm[site.i]:null};
  const dur=({pick:crop==='sunflower'?1.82:1.54,nest:1.39,fruit:2.02,fleece:1.48,milk:1.83,hive:1,
    mixLitter:1.85,worm:2,lineNest:1.48,layHusk:1.44,layStraw:1.44,sow:1.44})[verb];
  const kind=verb==='sow'?'sow':verb==='milk'||placing?'use':'harvest';
  for(const sp of actors){
    const p=R.pet(sp);p.action='fp';
    const q={u,v,z:id==='coffee'?1:.75,lv:1};
    const f=ctx.fp={p,q,keys:new Set(),planted:true,camD:0};
    const aim=view(site);f.yaw=aim.yaw;f.pitch=aim.pitch;
    f.work={k:'country',id,pk,site,verb,t0:0,dur,record,look:{yaw:f.yaw,pitch:f.pitch}};
    if(placing)f.work.placeYaw=f.yaw;
    if(verb==='sow')f.work.seedBed=C.seedBed(site,'wheat',Math.sign(v-site.v));
    if(aim.highCrop)f.work.pickBed={...view(site,true),startPitch:f.pitch,startYaw:f.yaw};
    for(const t of ns){
      f.last=t*dur;
      const a=R.make(f,{kind,dur,el:f.last},{id});
      assert(a.gaze||verb==='lineNest'&&!a.objects.length);
      const cloth=R.draw(a,false,false).cloth,mesh=cloth.t;
      for(const [w,h,fov] of views){
        const cam={pitch:a.gaze?.pitch??f.pitch,yaw:a.gaze?.yaw??f.yaw,fov:fov*Math.PI/180,eye:a.eyeWorld};
        assert(!a.focus);
        const third={...cam,third:5},manual={...cam};
        frame(third,a,w/h);
        assert.deepEqual(third,{...cam,third:5});
        if(placing){
          f.yaw+=.351;
          manual.yaw=f.yaw;manual.pitch=f.pitch;
          const keep={...manual};
          frame(manual,{...a,gaze:null},w/h);
          assert.deepEqual(manual,keep,'偏头时被强制转回来');
          f.yaw=aim.yaw;
        }else if(!f.work.pickBed){
          frame(manual,{...a,gaze:null},w/h);
          assert.deepEqual(manual,cam);
        }
        frame(cam,a,w/h);
        assert.equal(cam.eye,a.eyeWorld);
        if(site.kind==='compost'){
          const [x,y,z]=C.earthBasket;
          const target=[x+site.u,y+site.v,z+P.DEST.surfZ(id,site.u,site.v)+.4];
          for(const p of [P.EQUIPMENT.world(a.frame,a.objects[0].at),target]){
            const pt=R.project(a,p,w,h,cam.fov,cam);
            assert(pt.seen,sp+' '+key+' '+t+' 铲尖或篓口出框 '+[w,pt.u,pt.v]);
          }
        }
        assert(cam.fov>=fov*Math.PI/180-1e-6&&cam.fov<2.1);
        for(let j=0;j<mesh.slots.length;j++){
          if(!/^(finger|thumb)[LR]/.test(mesh.slots[j]))continue;
          for(let k=mesh.muscle.indexOf(j);k>=0&&mesh.muscle[k]===j;k++){
            const pt=R.project(a,[cloth.p[k*3],cloth.p[k*3+1],cloth.p[k*3+2]],w,h,cam.fov,cam);
            const gap=Math.min(pt.u,1-pt.u,pt.v,1-pt.v);
            if(gap<stat.edge){stat.edge=gap;stat.worst=[sp,t,mesh.slots[j],pt.u,pt.v,aim.pitch,w];}
            stat.x=Math.min(stat.x,pt.u,1-pt.u);stat.y=Math.min(stat.y,pt.v,1-pt.v);
            stat.depth=Math.min(stat.depth,pt.d);stat.total++;if(!pt.seen)stat.miss++;
          }
        }
      }
    }
    if(!['hive','milk'].includes(verb)&&['shark','chick','cat'].includes(sp)){
      let pitch=f.pitch;
      for(let i=0;i<101;i++){
        f.last=(i+.04)*dur/101;
        const a=R.make(f,{kind,dur,el:f.last},{id});
        const cam={pitch:a.gaze?.pitch??f.pitch,yaw:a.gaze?.yaw??f.yaw,fov:78*Math.PI/180,eye:a.eyeWorld};
        frame(cam,a,1);
        const rate=Math.abs(cam.pitch-pitch)*101*180/(dur*Math.PI);
        if(rate>peak){peak=rate;worst=[sp,key,i];}
        pitch=cam.pitch;
      }
    }
  }
  console.log(key,Math.round(stat.x*1000),Math.round(stat.y*1000),stat.miss,stat.total,stat.worst.slice(0,3).join('/'));
}
const rows=Object.values(summary);
console.log(JSON.stringify({species:actors.length,frames:st.length*actors.length*ns.length,peak,worst,
  projections:rows.reduce((n,v)=>n+v.total,0),clip:rows.reduce((n,v)=>n+v.miss,0),
  depth:Math.min(...rows.map(r=>r.depth)),edge:Math.min(...rows.map(r=>r.edge)),summary},null,2));
assert(rows.every(s=>s.total>0&&!s.miss),'指尖出框');
assert(peak>0&&peak<360,'提篮转头过猛');
