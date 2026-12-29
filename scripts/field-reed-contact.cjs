// 实际提交给渲染器的苇苗、帧和手掌，检查同一地点有且只有一份苗。
// 只用 --arms 时查四肢、工位和秆轴，去掉 --arms 后另查拇指、三指的蒙皮与袖口。
'use strict';
module.exports=function(P,out,R){
  const K=2.83/1.155,fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
  const surface=require('./surface-contact.cjs'),shaft=require('./check-shaft.cjs');
  const rows=[],bumps={},summary={stats:{},failures:{}},old=new Map();
  const save=(n,v)=>fs.writeFileSync(path.join(out,n+'.json'),JSON.stringify(v,(_,x)=>typeof x==='number'?+x.toFixed(7):x));
  const norm=(a,b)=>Math.hypot(...a.map((v,j)=>v-b[j]));
  const gap=(a,b)=>Math.hypot((a[0]-b[0])*K,(a[1]-b[1])*K,a[2]-b[2]);
  function stat(key,v,low,high,at){
    const d=summary.stats[key]??={n:0,min:Infinity,max:-Infinity};d.n++;
    if(v<d.min){d.min=v;d.low=at;}
    if(v>d.max){d.max=v;d.high=at;}
    if(!Number.isFinite(v)||v<low||v>high){
      const err=summary.failures[key]??={n:0,samples:[]};err.n++;
      if(err.samples.length<6)err.samples.push({at,v,low,high});
    }
  }
  const task=job=>job.id==='lake'&&(job.load===1||job.after?.load===1);
  function layer(job,t,draw){
    const cache=[],seat=P.FIELD_ART.rack(job.site);
    cache.segments=[];
    cache.rest=[];
    const act=P.EQUIPMENT.draw;
    P.EQUIPMENT.draw=function(m,obj,...args){
      const prev=m.p.length;
      let track=0;
      for(const piece of obj.objects||[])if(piece.shape===P.TRAVEL_KIT.prop('fieldReeds')){
        const a=job.site,d=Math.hypot(a.u-obj.frame.origin[0],a.v-obj.frame.origin[1]);
        if(d<1.19){
          if(task(job))cache.push({frame:obj.frame,piece});
          track='fieldReeds';
        }
      }
      if(seat)for(const piece of obj.objects||[])if(piece.shape===P.TRAVEL_KIT.prop(seat.key)){
        const a=job.site,d=Math.hypot(a.u-obj.frame.origin[0],a.v-obj.frame.origin[1]);
        if(d<1.19){cache.rest.push({frame:obj.frame,piece});track=seat.key;}
      }
      const res=act.call(this,m,obj,...args);
      if(track)cache.segments.push({prev,end:m.p.length,key:track});
      return res;
    };
    try{draw();}finally{P.EQUIPMENT.draw=act;}
    return cache;
  }
  function rackPass(actor,job,t,site,ground,label,sp,fixtures){
    const rack=P.FIELD_ART.rack(site);
    if(!rack)return;
    const w=P.FIELD_ART.gatheringAt(job)?.[3],when=label+' '+sp+' '+t;
    const at=!!w&&P.FIELD_ART.drawingTool(rack,t);
    const carried=actor.objects.filter(q=>q.key===rack.key),rest=fixtures.rest;
    stat('tool-count',rest.length+carried.length,1,1,when);
    stat('tool-carry',carried.length,+at,+at,when);
    const m=carried[0]||rest[0]?.piece,f=actor.frame;
    if(!m)return;
    stat('tool-scale',Math.abs(m.scale*m.transform.k-rack.scale),0,.00001,when);
    stat('tool-length',Math.abs(m.scale*m.transform.k*m.transform.sx-rack.span),0,.00001,when);
    const c=Math.cos(f.yaw),s=Math.sin(f.yaw);
    const origin=[site.u-s*rack.x-c*rack.y,site.v+c*rack.x-s*rack.y,ground+rack.h];
    let center;
    if(carried.length){
      center=m.at;
      stat('tool-clasp',norm(f.fore[1],m.at),0,.00001,when);
      stat('tool-closed',f.holds[1]?.opening,0,.00001,when);
    }else center=P.EQUIPMENT.local(f,rest[0].frame.origin);
    const here=P.EQUIPMENT.world(f,center);
    if(!at||t<=.235||t>=.775){
      stat('tool-rack',gap(origin,here),0,.00001,when);
      stat('tool-axis',norm(rack.r,m.transform.r),0,.00001,when);
    }
    if(w&&Math.min(Math.abs(t-rack.release),Math.abs(t-rack.settle))<.004)
      stat('tool-latch',gap(origin,P.EQUIPMENT.world(f,f.fore[1])),0,.00001,when);
    if(process.argv.includes('--arms')||!carried.length)return;
    const {r}=m.transform,axis=[r[2],r[0],r[1]],cloth=R.P.FOLK_BODY.clothPose(f);
    const nearest={};
    for(let i=0;i<cloth.t.muscle.length;i++){
      const name=cloth.t.slots[cloth.t.muscle[i]];
      if(!/^(fingerR|thumbR)/.test(name))continue;
      const x=cloth.P[3*i]-center[0],y=cloth.P[3*i+1]-center[1],z=cloth.P[3*i+2]-center[2];
      const a=x*axis[0]+y*axis[1]+z*axis[2],q=a/rack.span;
      const dist=Math.sqrt(Math.max(0,x*x+y*y+z*z-a*a));
      const end=w==='fieldHook'?.141:.077,start=end*(w==='fieldHook'?.76:.78);
      const bound=q<=-start?.057+.004*Math.max(0,(q+end)/(end-start)):
        .054+(.046-.054)*Math.max(0,Math.min(1,(q+end-.004)/(.357+end)));
      if(q>=-end&&q<=.196)
        nearest[name]=Math.min(nearest[name]??Infinity,dist-rack.scale*bound);
    }
    for(const k of ['thumbR','fingerR0','fingerR1','fingerR2'])stat('tool-'+k,nearest[k],-.0001,.019,when);
  }
  function observe(actor,job,t,site,ground,label,sp,fixtures){
    rackPass(actor,job,t,site,ground,label,sp,fixtures);
    if(!task(job))return;
    const f=actor.frame,{u,v,x,y}=site,d=Math.hypot(y-v,u-x),c=(y-v)/d,s=(u-x)/d;
    const local=p=>{const [a,b,h]=P.EQUIPMENT.world(f,p),dx=a-u,dy=b-v;return [c*dx+s*dy,c*dy-s*dx,h-ground];};
    const parts=actor.objects.filter(o=>o.key==='fieldReeds');
    const item=parts[0],at=label+' '+sp+' '+t,tag=label+' '+sp,seat=P.FIELD_ART.reedSeat(site.i),expect=[seat.x,seat.y,seat.h];
    const hand=t<job.hit?job.load===1:job.after?.load===1;
    stat('count',fixtures.length+parts.length,1,1,at);
    stat('moving',parts.length,+hand,+hand,at);
    const arms=f.fore.map(local),p=item?local(item.at):expect,shape=item||fixtures[0]?.piece;
    const radius=.107,scale=shape?.scale*shape?.transform.k;
    stat('scale',Math.abs(scale-seat.scale),0,.00001,at);
    if(Math.abs(t-job.hit)<=.014){
      stat('inPlace',gap(arms[0],expect),0,.00001,at);
      const b=P.TRAVEL_KIT.orient([0,0,0],seat.turn,seat.pitch,seat.roll);
      stat('onAxis',norm(b.r,shape.transform.r),0,.00001,at);
    }
    if(item)stat('palm',gap(arms[0],p),0,.00001,at);
    const previous=old.get(tag);
    if(previous&&t-previous.t>0&&t-previous.t<=.026){
      const speed=gap(previous.p,p)/((t-previous.t)*job.dur*.001);
      stat('stepSpeed',speed,0,24,at);
    }
    old.set(tag,{p,t});
    rows.push({label,sp,t,hit:job.hit,arms,shoulders:f.shoulders.map(local),reach:f.reach,fur:f.rig.style.scale,scale,center:p});
    if(process.argv.includes('--arms'))return;
    const cloth=R.P.FOLK_BODY.clothPose(f),cab=item?local(item.at):expect;
    const center=item?item.at:P.EQUIPMENT.local(f,[u+cab[0]*c-cab[1]*s,v+cab[0]*s+cab[1]*c,ground+cab[2]]);
    const {r}=shape.transform,axis=[r[5],r[3],r[4]];
    const point=(rad,span,offset=0)=>({center,axis,radius:rad*scale,span:span.map(v=>v*scale+offset)});
    const collars=[point(radius,[-.224,.211]),point(.12,[.302,.34]),point(.12,[-.347,-.308])];
    for(const patch of collars){
      for(const part of ['sleeve','torso','palm','digitsL','digitsR']){
        const margin=shaft(cloth,{...patch,part});
        if(Number.isFinite(margin))stat('cylinder-'+part,margin,-.0001,99,at);
      }
    }
    if(item||Math.abs(t-job.hit)<=.014){
      const nearest={};
      const {P:v,t:mesh}=cloth;
      for(let i=0;i<mesh.muscle.length;i++){
        const group=mesh.slots[mesh.muscle[i]];
        if(!/^(?:fingerL|thumbL)/.test(group))continue;
        const dx=v[3*i]-center[0],dy=v[3*i+1]-center[1],dz=v[3*i+2]-center[2];
        const z=dx*axis[0]+dy*axis[1]+dz*axis[2];
        const dist=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-z*z))-radius*scale;
        if(Math.abs(z)<.308*scale)nearest[group]=Math.min(nearest[group]??Infinity,dist);
      }
      for(const key of ['thumbL','fingerL0','fingerL1','fingerL2'])stat('finger-'+key,nearest[key],-.0001,.019,at);
    }
  }
  function check(drawn,item,cloth,head,when){
    const hits=surface.overlap(cloth,[drawn])[0],face=surface.overlap(head,[drawn])[0];
    for(const [key,v] of Object.entries({...hits,...face}))stat('actual-'+key,v,0,0,when+' '+item.key);
    summary.models=(summary.models||0)+1;
  }
  function bump(site,tag,when,q,xyz,pt){
    const key=site.i+'_'+tag+'_'+when.split(' ').at(-1)+'_'+q.material;
    const rec=bumps[key]??={n:0,p:[],lo:99,hi:-99};
    rec.n++;
    rec.lo=Math.min(rec.lo,pt[2]);rec.hi=Math.max(rec.hi,pt[2]);
    if(!rec.p.length)rec.p=[when,xyz(q.a),pt];
  }
  // 根梢的最后一圈必须压进可变形的泥，不可只让中心点在土里。直接读取正式提交流，
  // 容差仅给浮点误差，不把根侧边、石盘或水面算作脚下的支撑。
  const behind=new WeakMap();
  function verifyRoot(site,fixtures,dyn,base,at){
    if(site.kind!=='reed')return;
    const mesh=fixtures.segments.find(q=>q.key==='fieldReeds');
    if(!mesh)return;
    const {P:v,I}=P.TRAVEL_KIT.prop('fieldReeds'),mats=P.g3.MAT,seen=new Set();
    const pack=({p,m},soil)=>{for(let k=0;k<p.length;k+=9){
      if((m[k/3]%32)!==mats.soil||Math.abs(p[k]-site.u)>1.45||Math.abs(p[k+1]-site.v)>1.45)continue;
      const x=p[k],y=p[k+1],z=p[k+2],A=p[k+3]-x,B=p[k+4]-y,C=p[k+6]-x,D=p[k+7]-y;
      const det=A*D-B*C;
      if(Math.abs(det)>1e-9)soil.push({x,y,z,A,B,C,D,det,e:p[k+5]-z,f:p[k+8]-z});
    }return soil;};
    if(!behind.has(site))behind.set(site,pack(base,[]));
    const soil=pack(dyn,behind.get(site).slice());
    for(let j=0;j<I.length;j++){
      const ix=I[j];
      if(seen.has(ix)||v[ix*3+1]>-2.846)continue;
      seen.add(ix);
      const k=mesh.prev+j*3,x=dyn.p[k],y=dyn.p[k+1],z=dyn.p[k+2];
      let top=-Infinity;
      for(const s of soil){
        const u=((x-s.x)*s.D-(y-s.y)*s.C)/s.det,v=((y-s.y)*s.A-(x-s.x)*s.B)/s.det;
        if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)top=Math.max(top,s.z+u*s.e+v*s.f);
      }
      stat('root-contact',top-z,-.00001,.25,at+' '+ix);
    }
    stat('root-vertices',seen.size,28,99,at);
  }
  function finish(){
    fs.mkdirSync(out,{recursive:true});
    save('probe',rows);save('bumps',bumps);save('summary',summary);
    assert(rows.length||summary.stats['tool-count']?.n,'未见任何苇束或现场手持器具');
    assert.deepEqual(Object.keys(summary.failures),[],'移栽动作需复查');
  }
  return {observe,check,save:finish,bump,layer,verifyRoot};
};
