// 从真实人物眼点向手记指向的道具看，投影接待者实际眼白和虹膜三角面。
// node scripts/test-port-dialogue.cjs OUT [--full] [--without]。--without 仅输出没有留白时的对照。
'use strict';
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {sin,cos,hypot,min,max,atan2,PI}=Math,K=2.83/1.155;
const [out,...args]=process.argv.slice(2),full=args.includes('--full'),without=args.includes('--without');
const {PP:P,draw,ids}=require('./test-vellora-portrait-detail.cjs').load();
for(const key of ['townLife','fieldAtlas'])vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+key+'.js'),'utf8'),{window:{PP:P},performance,Date});
const poses=require('./shared-pose-fixture.cjs')(),L=P.TOWNLIFE,M=P.METRO3D;
const weather='summer';
const species=full?Object.keys(poses.P.SPECIES):['hedgehog','hamster','cat','polarbear','goat'].filter(k=>poses.P.SPECIES[k]);
const eyes=[];
for(const who of species)for(const pose of ['idle','crouch']){
  const {a}=poses.step(who,pose,4.456,.417,{q:{u:0,v:0,z:0,lv:1},yaw:0,pitch:0},{id:'metro'});
  eyes.push({who,pose,offset:Array.from(a.eyeWorld)});
}
const report={species,without,posts:{},total:0,failed:[]};
const viewports=[[1112,676],[882,477],[628,389],[560,516],[420,375],[436,284]];
let count=0;
const cases=[...L.posts,...L.quays,...M.sites];
for(const place of cases){
  const counter=place.pk<7406,world=place.world||'metro',[u,v]=place.stand;
  const hour=place.ids?.length===1?L.byId[place.ids[0]].start+1:12;
  const when=+new Date(2026,6,15,hour,31,11);
  const p={u,v,z:counter?place.z:P.DEST.walkZ(world,u,v),lv:1};
  const target=M.shopFocus(place);
  const faces=M.facesAt(place,when),look=atan2(target[1]-v,target[0]-u);
  assert(faces,'当班时间不应没有回应 '+place.id);
  if(place.ids)assert.equal(M.facesAt(place,+new Date(2026,6,15,2,0)),null,'夜间无人仍自动改变视野');
  const h=report.posts[place.id]={world,target,frames:0,sizes:{}};
  for(const {who,pose,offset:[du,dv,dz]} of eyes){
    const eye=[u+cos(look)*du-sin(look)*dv,v+sin(look)*du+cos(look)*dv,p.z+dz];
    const yaw=atan2(target[1]-eye[1],target[0]-eye[0]);
    const pitch=atan2(target[2]-eye[2],K*hypot(target[0]-eye[0],target[1]-eye[1]));
    const c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch);
    let t=12.471+count++*2.694;
    const cam={eye,yaw,pitch};
    if(!counter){
      L.actors(world,t-.01,when,{u:u+16,v:v-24,z:p.z});
      L.actors(world,t,when,p,null,[],eye);
    }
    let cursor=0;
    for(const delay of [.346,1.265]){
      let staff;
      if(counter){
        const [x,y,z]=place.pt(0,place.pk===7402?-1.999:place.pk===7404?-2.052:-2.158,0);
        P.isle={fpState:()=>({q:p,_hero:{eyeWorld:eye}})};
        staff=[{id:place.id,u:x,v:y,z,yaw:atan2(v-y,u-x)}];
      }else{
        // 真实回应会先挪脚再转身。一次跨过整段等待，控制器只能更新一步。
        if(world==='metro')while(cursor+.045<delay)L.actors(world,t+(cursor+=.045),when,p,null,[],eye);
        cursor=delay;
        staff=L.actors(world,t+delay,when,p,null,[],eye).filter(q=>place.ids.includes(q.id));
      }
      assert.equal(staff.length,place.ids?.length||1);
      for(const q of staff){
        if(!counter&&world==='metro'&&delay>1){
          h.attention=min(h.attention??1,q.meet?.gaze||0);
          h.replies=(h.replies||0)+1;
        }
        const {rig}=draw(ids.indexOf(q.id),t+delay,q,{player:p,season:weather,remote:false});
        const points=[],r=rig.ranges;
        for(const group of [r.open,r.gaze]){
          if(!group)continue;
          for(let j=group.from;j<group.to;j+=3){
            const x=rig.P[j]-eye[0],y=rig.P[j+1]-eye[1],z=(rig.P[j+2]-eye[2])/K;
            const fw=x*c+y*s,depth=fw*a+z*b;
            if(depth>.12)points.push([(y*c-x*s)/depth,(z*a-fw*b)/depth]);
          }
        }
        assert(points.length>3);
        h.frames++;
        const right=max(...points.map(x=>x[0])),left=min(...points.map(x=>x[0])),highest=max(...points.map(x=>x[1]));
        for(const [w,vh] of viewports){
          const key=w+'x'+vh,record=h.sizes[key]||={n:0,out:0,fov:[180,0],clipped:0,worst:null};
          const pad=without?null:M.portraitPad(w,vh),mini=min(P.ATLAS.miniSize(w,vh),pad?.map??Infinity),reserve=mini?mini+(mini<=84?16:24):8;
          const slim=w-reserve-24<144,step=min(pad?.step||49,max(25,min(Math.floor(33+w*.013),Math.floor((w-reserve-(slim?14:26))/4))));
          const top=step<29?28:step<36?40:45;
          const angle=without?0:M.portraitAngle(faces,cam,w,vh,reserve+9,step*4+24,top+23);
          const vfov=max(76*PI/180,angle),d=vh*.5/Math.tan(vfov*.5);
          const x=w*.5+left*d,X=w*.5+right*d,y=vh*.5-highest*d;
          const edge=min(x,w-X,y),bar=max(y-top-15,w-4*step-18-X),map=max(x-reserve,y-reserve);
          const gap=min(edge,map,bar);
          if(!record.worst||gap<record.worst.gap)record.worst={who,id:q.id,delay,pose,x,X,y,edge,bar,map,gap,fov:vfov*180/PI};
          if(edge<0)record.out++;
          if(gap<0)record.clipped++;
          record.fov=[min(record.fov[0],vfov*180/PI),max(record.fov[1],vfov*180/PI)];
          record.n++;report.total++;
        }
      }
    }
  }
  for(const [key,r]of Object.entries(h.sizes))if(r.clipped)report.failed.push([place.id,key,r.clipped,r.worst.id,r.worst.gap]);
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'views.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(5):v,2));
console.log('samples',report.total,'sites',cases.length,'species',species.length,'issues',report.failed);
if(!without){
  assert.equal(report.failed.length,0);
  for(const s of L.quays)assert(report.posts[s.id].attention>.65,s.id+' 未能在案前对视');
}
