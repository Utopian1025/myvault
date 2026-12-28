// node scripts/test-field-water.cjs
// 从正式账本算站点和液面，核对主角的世界握点、实际送显的器物、同帧视角和动作衔接。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {ctx,P,A:Hero,pet:actor,make,draw,pair,near,project}=require('./inspect-traveler.cjs')();
require('./load-landscapes.cjs')(ctx);
// 另开只读的器皿截面试台，仅暴露原求交函数，以覆盖正式动画没有走到的倾斜角。主角仍使用原页面模块。
const aux={PP:{}};aux.window=aux;
const toolPath=path.resolve(__dirname,'../renderer/js/hands3d.js');
const source=fs.readFileSync(toolPath,'utf8');
vm.runInNewContext(source.replace('PP.TRAVEL_KIT={','PP.TRAVEL_KIT={fieldLiquid,'),aux,{filename:toolPath});
const H=aux.PP.TRAVEL_KIT;assert(typeof H?.fieldLiquid==='function');
const problems={},catalog={};
function check(ok,id,detail){
  if(ok)return;
  const row=problems[id]||={count:0,samples:[]};
  row.count++;if(row.samples.length<8)row.samples.push(detail);
}
let hand=[],items=[],lastCloth;
const F=P.FIELDWORK,D=P.DEST,A=P.FIELD_ART,now=Date.now();
const state={id:'',fieldwork:{}};
P.econ.E=()=>state;P.G||={};P.G.save={econ:state,settings:{}};P.isle={dest:()=>state.id};
const stats={actions:0,sites:new Set(),frames:0,vertices:0,max:0,wet:0,steady:0,liquid:0,linked:0,seams:0,fry:0};
const amounts=[],bodies=new Set();stats.appearances=0;stats.visible=0;
const player=actor('cat');
const setup={w:963,h:551,kind:'use',t:.937,dt:1/60,ph:0,el:0,dur:1,tap:1};
Object.assign(stats,{paired:0,maxGap:0,maxShift:0,offscreen:0});
function mesh(ps,cam,fp,id){
  const [u,v]=cam.eye;
  Object.assign(fp,{q:{u,v,lv:1,z:D.surfZ(state.id,u,v)},yaw:cam.yaw,pitch:cam.pitch,
    bankAim:fp.work?{id:state.id,field:fp.work.site.pk,yaw:cam.yaw,pitch:cam.pitch}:null});
  const a=make(fp,ps,{id:state.id});
  const sample=ps.el===.573||ps.el===.689||ps.el===0;
  const result=sample?pair(a):draw(a);
  lastCloth=result.cloth;
  if(sample)stats.paired++;
  hand=[];
  for(const [i,p] of (a.actualGrips||[]).entries()){
    if(!p)continue;
    const miss=near(p,a.frame.fore[i]);
    stats.maxGap=Math.max(stats.maxGap,miss);
    check(miss<.004,'握点分离',[id,fp.p.d.species,miss]);
    hand.push({side:i?1:-1,p});
  }
  items=a.objects.map(o=>{
    const world=P.EQUIPMENT.world(a.frame,o.at);
    const camera=a.gaze||cam;
    const screen=project(a,world,ps.w,ps.h,cam.fov,camera);
    return {id:o.key,p:o.at,scale:o.scale,body:o.shape,world,screen,local:o.transform.p};
  });
  stats.frames++;stats.vertices+=result.vertices;stats.max=Math.max(stats.max,result.vertices);
  return a;
}
function play(id,site,s,next){
  const {x,y,u,v,kind:k}=site,h=D.surfZ(id,u,v);
  const eye=[x,y,D.surfZ(id,x,y)+Hero.eyeLevel(player)],yaw=Math.atan2(v-y,u-x);
  const pitch=Math.atan2(h+A.height(site)-eye[2],Math.hypot(u-x,v-y)*2.45);
  const cam={eye,yaw,pitch,fov:1.12};
  const job={site,id,k:'field',a:s.a,load:s.load,after:next,hit:k==='chime'?.402:.579,rev:s.rev,step:1,verb:'field'};
  const fp={p:player,work:job};
  const flow=A.waterMotion(job,0),wet=flow.moving||flow.take;
  const times=wet?[0,.144,.315,.32,.394,.456,.576,.613,.731,.781,.953,1]:[0,.094,.294,.465,.58,.837,.941,1];
  stats.actions++;stats.sites.add(id+'/'+site.i);
  for(const q of times){
    state.fieldwork={[id]:q<job.hit?s:next};
    setup.t+=.02;setup.el=q;
    hand=[];items=[];
    mesh(setup,cam,fp,id+' '+k+' '+q);
    const left=hand.find(c=>c.side===-1);
    const carried=items.find(c=>/^(field(Nut|Bough|Reeds|Blend|Line|Pollen[123]|Spore[123]|Cone)|pouch|dry(Pail|Jug))$/.test(c.id));
    if(carried&&(q<.15&&s.load&&!s.done||q>.853&&next.load&&!next.done)){
      assert(left&&!left.free,id+' '+k+' 器具与左掌分离 '+q);
      const d=Math.hypot(...left.p.map((x,i)=>x-carried.p[i]));
      assert(d<1.62,id+' '+k+' 手掌离开器具 '+q+' 距离 '+d);
      stats.linked++;
    }
    if(wet&&k==='reed'){
      const fish=items.filter(c=>c.id==='fieldFry');
      assert(fish.length<=3,'同一条幼鱼出现在桶内与水柱两处');
      if(q>.405&&q<.717&&fish.length)stats.fry++;
    }
    if(q===1&&carried&&next.load&&!next.done){
      const before=carried.p;
      hand=[];items=[];fp.work=null;
      mesh({...setup,kind:'hand',dur:0,el:0},cam,fp,id+' 临界帧');
      fp.work=job;
      const idle=items.find(x=>x.id===carried.id);
      assert(idle,id+' 完成后丢失 '+carried.id);
      const shift=near(before,idle.p);stats.maxShift=Math.max(stats.maxShift,shift);
      check(shift<.05,'衔接瞬移',[id,carried.id,shift,near(carried.local,idle.local)]);
      stats.seams++;
    }
  }
  // 动作从手上接回，换了有蹼、蹄、翼、钳等不同触点的主角也应与器物相贴。
  if(k==='pool'&&flow.after===1&&site.i===1||k==='reed'&&flow.pour&&site.i===1||
      k==='bucket'&&flow.take||k==='shell'&&s.load&&next.done){
    const viewer={p:player,work:job};
    for(const species of Object.keys(P.SPECIES)){
      viewer.p=actor(species);
      bodies.add(species);
      for(const el of [.573,.941])for(const [w,h] of [[1184,734],[698,792]]){
        const label=species+' '+id+' '+el+'/'+w;
        const pose={...setup,w,h,el};
        hand=[];items=[];state.fieldwork={[id]:el<job.hit?s:next};
        mesh(pose,cam,viewer,label);
        assert(hand.some(c=>c.side===1)&&hand.some(c=>c.side===-1),label+' 缺少一只手');
        const item=items.find(c=>['dryJug','dryPail','fieldLine'].includes(c.id));
        if(item){
          if(el===.573||next.load&&!next.done){
            if(item.screen.seen)stats.visible++;
            else stats.offscreen++;
            const key=id+'/'+k+'/'+el;
            const row=catalog[key]||={total:0,visible:0};row.total++;if(item.screen.seen)row.visible++;
          }
        }else if(el===.573)throw Error(label+' 应该看见正在接触的器物');
        stats.appearances++;
      }
    }
  }
  if(wet){
    stats.wet++;
    let v=flow.before;
    for(let i=0;i<=100;i++){
      const step=A.waterMotion(job,i/100);
      assert(step.held>=0&&step.held<=2,'水量越界');
      assert((step.held-v)*(flow.after-flow.before)>=-1e-7,'动作中水位回跳');
      if(k==='pool')assert(Math.abs(step.ground+step.held-(s.a[site.i]+s.load))<1e-5,'缸和石洼水量不守恒');
      v=step.held;
    }
    assert.equal(v,flow.after);
    amounts.push([id,k,flow.before,flow.after]);
    if(next.load&&!next.done){
      fp.work=null;
      const idle={...setup,kind:'hand',dur:0,el:0,t:setup.t+.01};
      mesh(idle,cam,fp,id+' 行走持物');stats.steady++;
    }
  }
}
for(const id of Object.keys(F.book)){
  state.id=id;
  let s=F.make(id,now,'summer',.327);
  for(let n=0;n<40&&!s.done;n++){
    const site=F.sites(id)[F.guide(id,s)],next=F.resolve(site,s,now).s;
    play(id,site,s,next);s=next;
  }
  assert(s.done,id+' 没有完成');
  for(const site of F.sites(id))if(!stats.sites.has(id+'/'+site.i))play(id,site,s,F.resolve(site,s,now).s);
}
assert(stats.sites.size>=42);
assert(stats.linked>35&&stats.fry>=4&&stats.seams>=10,'抓握衔接、水柱中的幼鱼和临界帧都需要实际覆盖');
assert(amounts.some(([id,k,b,a])=>id==='savanna'&&k==='pool'&&b===2&&a===1),'未检验还剩一份的倾倒');
stats.species=bodies.size;
assert.equal(stats.species,Object.keys(P.SPECIES).length);
check(stats.visible>=stats.species*8&&stats.offscreen===0,'工作物品可见率',[stats.visible,stats.offscreen]);
for(const jug of [false,true]){
  const prop=H.prop(jug?'dryJug':'dryPail');
  let min=10,max=-10;
  for(let j=1;j<prop.P.length;j+=3){min=Math.min(min,prop.P[j]);max=Math.max(max,prop.P[j]);}
  assert(min<-.4&&max>.46,'缺少底座或口沿');
  for(const mode of ['side','front','lift'])for(let i=0;i<=20;i++)for(const amount of [.1,.5,1,1.5,2]){
    const f=i/20,v=mode==='front'
      ?H.orient([0,0,0],-.058-.073*f,-.331+1.246*f,.025-(jug?1.238:0)*f,1,1)
      :mode==='lift'?H.orient([0,0,0],-.058-.349*f,-.331-.064*f,.025,1,1)
      :H.orient([0,0,0],-i*.054,-.331,.025,1,1);
    const skin=H.fieldLiquid(v,jug,amount,-.331,.011);
    let h;
    for(let j=0;j<skin.P.length;j+=3){
      const y=skin.P[j+1],z=skin.P[j]*skin.N[j]+y*skin.N[j+1]+skin.P[j+2]*skin.N[j+2];
      if(j===0)h=z;
      const radius=jug?y>.346?.211:y>.28?.282:y>.16?.333:.373:.324+.11*(y+.355);
      assert(Math.hypot(skin.P[j],skin.P[j+2])<=radius+.008,'液面露出容器 '+[mode,jug,i,j,amount]);
      assert(Math.abs(z-h)<1e-5&&y>=min&&y<=max,'液面悬空或不共面');
    }
    stats.liquid++;
  }
}

// 茶壶把手跟着盖转，茶嘴应低于主水线。饮用后不能靠缩小悬空的液面表示水位下降。
const kettle=F.sites('snow')[2],teaCam={eye:[kettle.x,kettle.y,D.surfZ('snow',kettle.x,kettle.y)+Hero.eyeLevel(player)],
  yaw:Math.atan2(kettle.v-kettle.y,kettle.u-kettle.x),pitch:-.795,fov:1.12};
state.id='snow';
let fresh=F.make('snow',now,'summer',.327);
for(const s of F.sites('snow').slice(0,2))fresh=F.resolve(s,fresh,now).s;
const brewed=F.resolve(kettle,fresh,now).s;
const drink={site:kettle,id:'snow',k:'field',step:1,verb:'field',drinking:true,hit:.731,a:brewed.a,load:0,after:F.resolve(kettle,brewed,now).s};
const steep={...drink,drinking:false,hit:.579,a:fresh.a,load:fresh.load,after:brewed};
assert.ok(brewed.done&&fresh.load===3&&drink.after.pours===2);
stats.teaware={frames:0,palms:0,tilt:0,edge:0,intrusion:0,gap:0,valve:0,pipe:0,water:0,clear:Infinity,minSky:Infinity};
// 腕关节的目标重合时，手掌仍可能穿入杯腔。反变换实际上传的掌、指和拇指顶点，
// 用独立的盏壁剖面与杯耳弧线量最近接触。单位为世界高度，半径来自茶盏内壁各圈。
function vesselContact(f,cloth,o){
  const {p,t}=cloth,r=o.transform.r,k=o.scale*o.transform.k;
  const side=[{intrusion:0,gap:Infinity,name:''},{intrusion:0,gap:Infinity,name:''}];
  for(let j=0;j<t.muscle.length;j++){
    const part=t.slots[t.muscle[j]];
    if(!/^(?:paw|finger|thumb)/.test(part))continue;
    const s=part.includes('L')?0:1,row=side[s];
    const q=P.EQUIPMENT.local(f,p.subarray(j*3,j*3+3));
    const x=(q[1]-o.at[1])/k,y=(q[2]-o.at[2])/k,z=(q[0]-o.at[0])/k;
    const a=x*r[0]+y*r[1]+z*r[2],b=x*r[3]+y*r[4]+z*r[5],c=x*r[6]+y*r[7]+z*r[8];
    const d=Math.hypot(a,c);
    const inside=b<-.074?.204+.035*(b+.213)/.139:b<.155?.239+.055*(b+.074)/.229:.294+.022*(b-.155)/.077;
    const out=b<-.251?.209:b<-.164?.209+.074*(b+.251)/.087:b<-.116?.281:b<.127?.281+.073*(b+.116)/.243:.365;
    if(b>-.213&&b<.239){
      const depth=(inside-d)*k;
      if(depth>row.intrusion){row.intrusion=depth;row.name=part;}
    }
    const gap=Math.hypot(Math.max(b-.245,-.317-b,0),Math.max(0,d-out));
    row.gap=Math.min(row.gap,gap*k);
    if(s&&row.gap>.00001&&a>.184){
      for(let i=0;i<14;i++){
        const h=i*Math.PI/13,arc=Math.hypot(a-.286-.041*Math.cos(h)-.226*Math.sin(h),b+.012-.172*Math.cos(h),c);
        row.gap=Math.min(row.gap,Math.max(0,arc-.038-.031*(1-Math.sin(h)))*k);
      }
    }
  }
  return side;
}
// 从杯内朝下打 257 条射线。每条都应落在暖色釉面，不能穿到底下的模型。
function checkGlaze(g){
  const {P:p,I:idx,C:c}=g;
  const caps=[];
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*3,b=idx[i+1]*3,d=idx[i+2]*3;
    if([a,b,d].every(j=>p[j+1]<-.207&&p[j+1]>-.217))caps.push([a,b,d]);
  }
  let n=0;
  for(let i=0;i<=8;i++)for(let k=0;k<(i?32:1);k++){
    const a=k*Math.PI/16+i*.317,x=.0237*i*Math.cos(a),z=.0237*i*Math.sin(a);
    const hit=caps.some(([v,w,u])=>{
      const X=p[w]-p[v],Z=p[w+2]-p[v+2],A=p[u]-p[v],B=p[u+2]-p[v+2],det=X*B-A*Z;
      if(Math.abs(det)<1e-13)return false;
      const h=x-p[v],y=z-p[v+2],m=(h*B-y*A)/det,b=(X*y-Z*h)/det;
      return m>=-1e-6&&b>=-1e-6&&m+b<=1.000001&&[v,w,u].every(j=>c[j]>c[j+2]+.09);
    });
    assert(hit,'茶杯釉底没有覆盖 '+x+' / '+z);n++;
  }
  return n;
}
function teaSurface(hero,cup,t,key){
  const meter=stats.teaware;
  const surface=hero.objects.find(g=>!g.key&&g.transform===cup.transform);
  if(t<=.199||t>=.730){assert(!surface,'空杯仍有液片 '+key);return;}
  assert(surface,'接好茶后丢了液面 '+key);
  const p=surface.shape.P,{r}=surface.transform;
  const plane=p[0]*r[1]+p[1]*r[4]+p[2]*r[7];
  const rim=.232*r[4]-.308*Math.hypot(r[1],r[7]);
  let bottom=1,top=-1;
  for(let j=0;j<p.length;j+=3){
    const x=p[j],y=p[j+1],z=p[j+2];
    const delta=Math.abs(x*r[1]+y*r[4]+z*r[7]-plane);
    meter.tilt=Math.max(meter.tilt,delta);
    assert(delta<1e-5,'茶汤未保持重力水平 '+key);
    assert(y>=-.209001&&y<=.232001&&Math.hypot(x,z)<=.198001+.25*(y+.209),'茶汤露在盏外 '+key);
    top=Math.max(top,y);bottom=Math.min(bottom,y);
  }
  assert(plane<=rim+.0001,'茶汤溢出 '+key);
  if(t<.589)assert(plane<rim-.009,'杯沿未近嘴先倒出茶汤 '+key);
  if(t>.612){
    meter.edge++;
    check(top>.229&&Math.abs(plane-rim)<.0002,'茶汤未到嘴边',[key,top,plane,rim]);
    check(hero.toMouth/hero.frame.height<.023,'茶汤离嘴过远',[key,hero.toMouth/hero.frame.height]);
    if(t>.682)check(bottom<-.19,'饮用时茶汤没有从底部提起',[key,bottom]);
  }
}
function checkTeaBody(hero,cloth,t,key,w,h){
  const f=hero.frame,o=hero.objects.find(g=>g.key==='fieldTea'),meter=stats.teaware;
  assert(o,'茶盏丢失 '+key);
  const {r,k}=o.transform,scale=k*o.scale;
  meter.frames++;
  meter.glaze??=checkGlaze(o.shape);
  teaSurface(hero,o,t,key);
  meter.size??=scale;
  check(Math.abs(scale-meter.size)<1e-7,'拿起后杯身伸缩',[key,scale,meter.size]);
  const hands=vesselContact(f,cloth,o);
  for(let i=0;i<2;i++){
    const g=hands[i];
    meter.intrusion=Math.max(meter.intrusion,g.intrusion);
    check(g.intrusion<.001,'手指伸入茶盏',[key,g.name,g.intrusion]);
    if(!i||t>.436){
      meter.palms++;
      meter.gap=Math.max(meter.gap,g.gap);
      check(g.gap<.018,'手掌与茶盏留空',[key,i,g.gap]);
    }
  }
  const origin=[kettle.u,kettle.v,D.surfZ('snow',kettle.u,kettle.v)];
  const grip=s=>P.EQUIPMENT.local(f,A.grip(drink,t,s).map((x,i)=>x+origin[i]));
  const outlet=grip(-1),lever=grip(1);
  if(t>=.157&&t<=.335){
    const offset=near(lever,f.fore[1]);
    meter.valve=Math.max(meter.valve,offset);
    check(offset<.005,'按阀时手没压到木柄',[key,offset]);
  }
  if(t>=.209&&t<=.321){
    const flow=hero.objects.find(g=>g.key==='teaAmber');
    assert(flow,'茶炉缺水柱 '+key);
    const {r,k,sx}=flow.transform;
    const d=flow.scale*k*sx/2;
    const start=[flow.at[0]-r[2]*d,flow.at[1]-r[0]*d,flow.at[2]-r[1]*d];
    const delta=near(start,outlet);
    const err=Math.hypot(outlet[0]-o.at[0],outlet[1]-o.at[1]);
    meter.pipe=Math.max(meter.pipe,delta);
    meter.water=Math.max(meter.water,err);
    check(delta<.004&&err<.051&&outlet[2]>o.at[2]+.226,'出汤口与杯盏脱开',[key,delta,err]);
  }
  const p=o.shape.P;
  let top=Infinity,clear=Infinity;
  // 核对每个取样时刻杯耳、底、边缘等实际顶点，避免横移或落杯时碰到龙头。
  for(let j=0;j<p.length;j+=3){
    const x=p[j],y=p[j+1],z=p[j+2];
    const q=[o.at[0]+scale*(r[2]*x+r[5]*y+r[8]*z),o.at[1]+scale*(r[0]*x+r[3]*y+r[6]*z),o.at[2]+scale*(r[1]*x+r[4]*y+r[7]*z)];
    const above=q[2]-outlet[2],radius=Math.hypot(q[0]-outlet[0],q[1]-outlet[1]);
    clear=Math.min(clear,Math.max(radius-.146,-above,above-.354),near(q,lever)-.14);
    if(t>=.609&&t<.747){
      const point=project(hero,P.EQUIPMENT.world(f,q),w,h,teaCam.fov,hero.gaze);
      if(point.v>=0&&point.v<=1.05&&point.u>-.018&&point.u<1.018){
        meter.near=Math.min(meter.near??Infinity,point.d);
        if(point.d<=.251)check(false,'杯口落入近裁剪面',[key,point.d]);
      }
      if(t>=.679)top=Math.min(top,point.v);
    }
  }
  meter.clear=Math.min(meter.clear,clear);
  check(clear>0,'杯身碰到铜管或阀柄',[key,clear]);
  if(top<Infinity){
    meter.minSky=Math.min(meter.minSky,top);
    check(top>.219,'饮茶时杯口遮住整幅画面',[key,top]);
  }
}

stats.herbal={frames:0,flow:0,open:0,held:0,drink:0,sections:0};
for(const job of [steep,drink]){
  const before=job.drinking?brewed:fresh,fp={p:player,work:job};
  for(let j=0;j<=100;j++){
    const u=j/100,beforeHit=u<job.hit;
    const t=A.teaMotion(job,u),lid=t.lid(0,0,.246);
    const pivot=Math.hypot((lid[1]+.349)*2.83,(lid[2]-2.096)*1.155);
    assert.ok(Math.abs(pivot-Math.hypot(.349*2.83,.246*1.155))<1e-6,'壶盖铰链半径变化');
    hand=[];items=[];state.fieldwork.snow=beforeHit?before:job.after;
    const scene={...setup,t:3+u,dur:1,el:u};
    mesh(scene,teaCam,fp,'snow tea '+j);
    const find=id=>items.find(p=>p.id===id);
    if(job.drinking){
      const cup=find('fieldTea'),stream=find('teaAmber'),petal=find('teaSprig');
      assert.ok(cup,'接茶时杯子丢失');
      if(stream){
        assert.ok(u>.17&&u<.356,'未开阀就有水');
        const d=Math.hypot(...stream.p.map((p,i)=>p-cup.p[i]));
        assert.ok(d<.763,'水流离开杯口');
        stats.herbal.flow++;
      }else if(u>.181&&u<.322)throw Error('按下茶阀无茶水');
      if(u>.379&&u<.537){
        assert.ok(petal&&!stream,'杯子离开时仍在倒茶');
        stats.herbal.held++;
      }
      if(u>job.hit){
        assert.ok(!petal&&!stream&&t.fill===0,'喝完后还有花茶漂浮');
        stats.herbal.drink++;
      }
    }else if(u>.41&&u<.595){
      assert.ok(t.open>.99&&find('teaSprig'),'壶盖未打开就落花，或没有花');
      stats.herbal.open++;
    }
    stats.herbal.frames++;
  }
}
for(const [angle,start] of [[1.047,.578],[.623,.544]])for(const pitch of [-.552,-.361,-.276])for(let i=20;i<73;i++){
  const up=i/100,r=Math.max(0,Math.min(1,(up-start)/(.744-start))),tilt=r*r*(3-2*r);
  const f=H.orient([0,0,0],.015,pitch+.027-angle*tilt,.007);
  const liquid=H.fieldLiquid(f,false,A.teaMotion(drink,up).fill*2,pitch,.007,true);
  let h;
  for(let j=0;j<liquid.P.length;j+=3){
    const x=liquid.P[j],y=liquid.P[j+1],z=liquid.P[j+2],n=liquid.N;
    const plane=x*n[0]+y*n[1]+z*n[2];
    if(j===0)h=plane;
    if(i>64)assert.ok(n[2]>.3,'茶汤向远离玩家的方向倾倒');
    assert.ok(Math.abs(plane-h)<1e-5,'花茶浮在杯口');
    assert.ok(y>-.214&&y<.242&&Math.hypot(x,z)<=.201+.253*(y+.209),'花茶穿过杯壁');
  }
  stats.herbal.sections++;
}
for(const species of bodies)for(const [w,h] of [[1184,734],[698,792]]){
  const fp={p:actor(species),work:drink};
  const times=w===1184?[.16,.205,.26,.328,.376,.394,.418,.442,.487,.523,.553,.591,.621,.652,.672,.689,.701,.717,.724,.73,.737,.746,.817]:[.205,.328,.553,.689];
  for(const el of times){
    hand=[];items=[];state.fieldwork.snow=brewed;
    const name='tea '+species+' '+w+' '+el;
    const hero=mesh({...setup,w,h,dur:1,t:5+el,el},teaCam,fp,name);
    const cup=items.find(p=>p.id==='fieldTea');
    assert(cup&&cup.body.I.length,name+' 缺少茶杯');
    if(w===1184)checkTeaBody(hero,lastCloth,el,name,w,h);
    if(!cup.screen.seen)stats.herbal.offscreen=(stats.herbal.offscreen||0)+1;
    if(el===.689){
      const gap=hero.toMouth/hero.frame.height;
      stats.herbal.cups=(stats.herbal.cups||0)+1;
      stats.herbal.mouthMax=Math.max(stats.herbal.mouthMax||0,gap);
      check(gap<.071,'饮茶未抵嘴',[species,el,gap]);
    }
    for(const side of [-1,1]){
      const paw=hand.find(q=>q.side===side);
      assert.ok(paw&&!paw.free,name+' 握杯前提前松手');
      const d=Math.hypot(...paw.p.map((v,i)=>v-cup.p[i]));
      if(side<0||el>.48)assert.ok(d<2.16,name+' 握杯离开手掌 '+d);
    }
    stats.herbal.grips=(stats.herbal.grips||0)+1;
  }
}
check(!stats.herbal.offscreen,'茶盏中心离屏',stats.herbal.offscreen);
// 主动环视后视线必须交还。站点原瞄点保留，行走和饮完时不再自动俯视。
{
  const [u,v]=teaCam.eye,fp={p:player,q:{u,v,z:D.surfZ('snow',u,v),lv:1},
    yaw:teaCam.yaw,pitch:teaCam.pitch,work:drink,bankAim:{field:kettle.pk,id:'snow'}};
  const eye=t=>make(fp,{kind:'use',el:t,dur:1,t:6+t},{id:'snow'});
  const look=eye(.411);
  assert(look.gaze&&look.gaze.pitch<fp.pitch-.23,'接茶时未落下视线');
  fp.yaw+=.575;
  assert(!eye(.514).gaze,'主动转动后仍锁定');
  fp.yaw-=.575;
  assert(!eye(.681).gaze,'转回后不应重新抢镜');
  fp.work=null;
  assert(!make(fp,{t:8,walk:1,walking:true,moving:true},{id:'snow'}).gaze,'行走时仍锁定');
  stats.manual=true;
}
console.log(JSON.stringify({...stats,sites:stats.sites.size,amounts,catalog,problems}));
assert.deepEqual(problems,{},'手持器具与接触动作验收未通过');
