// node scripts/test-pour-view.cjs OUT [all|hippo,marmot,...] [24] [--survey]
// 按正式时序倒满、喝到见底。用眼位、壶把和实际杯沿检查取景，保留每口的热水量、窗口与第三视角。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [out,list='all',hz='24']=process.argv.slice(2);
const survey=process.argv.includes('--survey'),dt=1/Number(hz);
assert(out&&dt>0&&dt<=.1);
const {P,pet,make,pair,project}=require('./inspect-traveler.cjs')();
const {P:H,econ,load}=require('./isolated-castle.cjs')();
Object.assign(H.econ,{mine:()=>H.G.pets,ITEMS:{}});
H.ui={toast(){}};H.save={soon(){}};
load('js/civ');load('js/hearth');
const names=list==='all'?Object.keys(P.SPECIES):list.split(',');
const act=H.HEARTH,civ=H.CIV,cam={eye:[1,1,7],yaw:.83,pitch:-.13,fov:1,third:0};
Object.assign(P,{FORT:H.FORT,CIV:civ,econ:H.econ});
const trace=process.argv.includes('--trace')?[]:null;
const world=P.EQUIPMENT.world,summary={hz:+hz,species:names.length,checks:{},runs:0,frames:0,pairs:0,free:0,errors:0,first:[],shots:[]};
const coverage=[];
const dims=[[952,654,78],[536,536,78],[389,680,78],[952,654,50],[952,654,110]];
const rounded=v=>+v.toFixed(6);
let label;
// 从口沿的内圈取一周真实顶点，不能把水面或杯身中心当作口沿。
const rims=new WeakMap();
function aperture(shape){
  let lip=rims.get(shape);if(lip)return lip;
  const v=shape.P;let height=-Infinity;
  for(let j=0;j<v.length;j+=3)if(Math.abs(Math.hypot(v[j],v[j+2])-.47)<.00001)height=Math.max(height,v[j+1]);
  const circle=[];
  for(let j=0;j<v.length;j+=3){
    if(Math.abs(Math.hypot(v[j],v[j+2])-.47)<.00001&&Math.abs(v[j+1]-height)<.00001){
      if(!circle.some(([x,y,z])=>Math.abs(x-v[j])+Math.abs(z-v[j+2])<.00001))circle.push([v[j],v[j+1],v[j+2]]);
    }
  }
  assert(circle.length>=28&&height>.43&&height<.45,'杯沿不足一圈');
  lip={height,circle};rims.set(shape,lip);return lip;
}
function measure(name,value,lo,hi){
  const q=summary.checks[name]||={n:0,bad:0,min:Infinity,max:-Infinity};
  q.n++;if(value<q.min){q.min=value;q.low=label;}if(value>q.max){q.max=value;q.high=label;}
  if(!Number.isFinite(value)||value<lo||value>hi){
    q.bad++;summary.errors++;if(summary.first.length<8)summary.first.push({name,label,value});
  }
}
// 窄窗只按眼唇距离补余量，不因吞咽来回抽拉。正常视场不变，Esc 也应有收镜。
function lensTrial(){
  const ratio=.718,base=78*Math.PI/180;
  const f={p:{},last:0,hearth:{kind:'drink',t:0,state:'pour'}},a={cupRatio:ratio};
  const at=(aspect,rad=base,third=0,still=false)=>{
    const c={...cam,fov:rad,third};
    act.cupView(f,a,c,aspect,still);
    assert.deepEqual({...c,fov:rad},{...cam,fov:rad,third});
    return c.fov-rad;
  };
  for(let i=0;i<2;i++){
    let extra=0;
    for(let j=0;j<=54;j++){
      f.last=j*20;f.hearth={kind:'drink',t:f.last*.001,state:'pour'};
      const next=at(.57);
      assert(next>=extra&&next-extra<.012&&next<.221);
      extra=next;
    }
    assert(extra>.15);
    for(let j=0;j<3;j++){
      f.hearth.state='sip';f.last+=1000;f.hearth.t+=1;
      assert.equal(at(.57),extra);
    }
    if(i===0)f.hearth=null;
    else f.hearth.state='finish';
    for(let j=0;j<32;j++){
      f.last+=20;if(f.hearth)f.hearth.time=j*.02;
      const next=at(.57);
      assert(next<=extra&&extra-next<.017);
      extra=next;
    }
    assert.equal(extra,0);
  }
  f.hearth={kind:'drink',t:1.4,state:'drink'};
  for(const [what,value] of Object.entries({third:at(.57,base,1),wide:at(1.35),still:at(.57,base,0,true)}))assert.equal(value,0,what);
  assert(at(.57,base)>.15);f.hearth=null;f.p={};
  assert.equal(at(.57,base),0);
}
lensTrial();
for(const id of names)for(const tea of [false,true]){
  const p=pet(id);p.d.id='birch';p.action='fp';p.n={energy:4,thirst:18,fun:29};
  H.G.pets=P.G.pets=[p];
  const f={p,q:{u:1,v:1,z:0},yaw:cam.yaw,pitch:cam.pitch,keys:new Set()};
  econ.hearth={};econ.fort={fuel:76};
  const store=civ.st();Object.assign(store,{water:.36,reserve:0,drunk:0});
  let leaves=1;
  H.econ.count=k=>k==='tea'?leaves:0;
  H.econ.give=(k,n)=>{if(k!=='tea'||n!==-1||!leaves)return false;leaves--;return true;};
  assert(act.start(f,{k:'prop',pr:{id:tea?114:142,do:'drink',at:[1,1,3],...(tea?{activity:'tea'}:{})}},cam));
  let previous=null,down=0,shots=0,sample=false;
  const firstLens={};
  for(let j=0;j<14/dt;j++){
    act.step(f,dt);
    const h=f.hearth;
    if(!h)break;
    const {state,time:t}=h;
    if(['drink','sip'].includes(state)){
      const a=make(f,{t:h.t+1,dt}),frame=a.frame,cup=a.objects.find(o=>o.transform===h.rim?.f)||a.objects[0];
      assert(cup?.shape.I.length>1300&&cup.transform.r===h.rim.f.r&&a.gaze,'缺少杯或跟随眼位 '+JSON.stringify([id,tea,h.state,t,a.objects.map(o=>o.key),a.gaze]));
      summary.gauge??=require('./inspect-cup-marks.cjs')(cup.shape);
      label=[id,tea?'茶':'水',down,state,rounded(t)].join('/');
      const {pitch}=a.gaze;
      summary.frames++;
      if(previous!==null)measure('俯仰速度',Math.abs(pitch-previous)/dt,0,3.15);
      previous=pitch;
      if(trace){
        const mid=world(frame,cup.at),d=mid.map((s,i)=>(s-a.eyeWorld[i])*(i===2?1:2.83/1.155));
        const angle=Math.atan2(d[2],Math.hypot(d[0],d[1]));
        const c=project(a,mid,952,654,78*Math.PI/180);
        trace.push([id,tea,state,down,...[t,pitch,angle,c.v,h.rim.taste,h.liquid].map(rounded)]);
      }
      if(state==='sip'&&t>=.627&&t<.874){
        const lid=aperture(cup.shape),k=cup.scale*cup.transform.k,r=cup.transform.r;
        const vessel=([x,y,z])=>world(frame,[cup.at[0]+k*(r[2]*x+r[5]*y+r[8]*z),
          cup.at[1]+k*(r[0]*x+r[3]*y+r[6]*z),cup.at[2]+k*(r[1]*x+r[4]*y+r[7]*z)]);
        const rim=vessel([0,lid.height,0]),ring=lid.circle.map(vessel);
        const belly=world(frame,cup.at);
        for(const [w,b,degrees] of dims){
          const normal=degrees*Math.PI/180,size=w+'×'+b+'@'+degrees;
          const c0={...cam,fov:normal};
          act.cupView({hearth:h,p},a,c0,w/b);
          const plane=c0.fov;
          measure(size+' 视场增量',plane-normal,0,degrees===110||degrees===78&&w>500?.0001:.22001);
          measure(size+' 续饮变焦',Math.abs(plane-(firstLens[size]??=plane)),0,.0002);
          const c=project(a,rim,w,b,plane),v=project(a,belly,w,b,plane);
          assert(c.d>.15&&v.d>.15,'眼前近剪 '+label);
          measure(size+' 口沿中心纵向',c.v,.084,.862);
          measure(size+' 口沿中心横向',c.u,.108,.892);
          measure(size+' 杯心纵向',v.v,.144,.925);
          measure(size+' 杯心横向',v.u,.098,.902);
          const points=ring.map(x=>project(a,x,w,b,plane));
          const nearest=Math.min(...points.map(x=>x.d));
          const visible=points.filter(x=>x.d>=.25&&x.seen).length;
          if(!sample&&t>.687&&(degrees===78||degrees===50)){
            const need=2*Math.atan(2*Math.tan(plane/2)*Math.max(...points.map(x=>Math.max(Math.abs(x.u-.5),Math.abs(x.v-.5)))))*180/Math.PI;
            const crop=180/Math.PI*2*Math.atan(2*Math.tan(plane/2)*Math.max(...points.map(x=>Math.abs(x.u-.5))));
            coverage.push({id,tea,down,w,b,degrees,ratio:rounded(a.cupRatio),fov:rounded(plane*180/Math.PI),visible,need:rounded(need),crop:rounded(crop),front:rounded(nearest),
              lens:points.filter(x=>x.d<.25).length,eye:a.frame.eye,mouth:a.frame.mouth,center:cup.at});
          }
          measure(size+' 内圈入镜比例',visible/ring.length,w<480?.53:degrees===50?.56:.89,1);
          if(!sample&&t>.687&&w===952&&degrees===78){
            summary.shots.push({id,tea,down,tm:rounded(t),pitch:rounded(pitch),rim:rounded(c.v),middle:rounded(v.v)});
          }
        }
        if(!sample&&t>.687){
          pair(a);sample=true;shots++;summary.pairs++;
          // 轻微抬眼或低头，玩家的真实输入仍按原比例生效，身体没有另换一套动作。
          for(const drift of [-.138,.109]){
            const before=f.pitch,yaw=f.yaw;f.pitch+=drift;f.yaw-=drift;
            const b=make(f,{t:h.t+1,dt:0});f.pitch=before;f.yaw=yaw;
            measure('自由转身误差',Math.abs(b.gaze.yaw-a.gaze.yaw+drift),0,.00002);
            measure('自由抬头误差',Math.abs(b.gaze.pitch-pitch-drift),0,.00002);summary.free++;
          }
        }
      }
    }
    if((state==='leaves'||state==='cup')&&t>.719)act.press(f);
    if(state==='drink'&&t>=(tea||down>0?.551:.001)){
      act.press(f);down++;sample=false;
    }
  }
  assert(down===3&&shots===3,id+' 三次举杯不全 '+down+'/'+shots);
  assert(Math.abs(store.drunk-.24)<1e-6&&Math.abs(store.water-.12)<1e-6,id+' 用水不守恒');
  if(f.hearth)act.stop(f);summary.runs++;
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'coverage.json'),JSON.stringify(coverage));if(trace)fs.writeFileSync(path.join(out,'trace.json'),JSON.stringify(trace));
fs.writeFileSync(path.join(out,'view.json'),JSON.stringify(summary,null,2)+'\n');
console.log(summary.species,summary.runs,summary.frames,summary.pairs,summary.free,summary.errors);
for(const [k,s] of Object.entries(summary.checks))if(s.bad||!summary.errors&&/俯仰|抬头|952×654@78/.test(k)){
  console.log(k,rounded(s.min),rounded(s.max),s.bad,s.low,s.high);
}
if(summary.errors&&!survey)process.exitCode=1;
