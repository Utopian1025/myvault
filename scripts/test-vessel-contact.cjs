// 连续重放三次饮水与制杯。node scripts/test-vessel-contact.cjs 输出目录 all 48 all
// 第四项可指定 home、coffee 或 art。art 只重测三杯拉花，默认仍跑全套。追加 --fine 逐面检查袖、掌、实物。
// 距离为角色空间高度，速度按身量归一。
'use strict';
require('node:os').setPriority(16);
const {regions,surface,fingers:measure}=require('./contact-surface.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,pet,make,pair,load}=require('./inspect-traveler.cjs')();
load('coffee');load('country');load('coffee3d');
const {length,sub,unit,dot,sat}=P.FOLK_RIG.math;
const round=n=>+n.toFixed(6);
const {crossing}=require('./vessel-crossings.cjs');
const fine=process.argv.includes('--fine');
const labels=['L','R'];
// 从绘制用的杯体外圈读取剖面，不以名义接触点判断是否穿模。
// 玻璃杯的环高按角度起伏，所以每个扇区还要分开测两片三角面。
const profiles=new WeakMap();
function wall(mesh){
  if(profiles.has(mesh))return profiles.get(mesh);
  const V=mesh.P;
  const r=j=>Math.hypot(V[j],V[j+2]);
  let n=1;
  while(n<80&&(Math.abs(V[3+3*n+2])>1e-6||V[3+3*n]<0))n++;
  assert([28,30,44,60].includes(n),'未识别的器皿截面 '+n);
  const edge=2*Math.PI/n,iv=1/Math.sin(edge),a=[],b=[];
  for(let j=3;j<V.length;j+=3*n){
    if(r(j)<1e-5)break;
    const slice=[],point=[];
    for(let k=j;k<j+n*3;k+=3){
      slice.push(V[k+1]);point.push(r(k));
    }
    const y=slice.reduce((s,v)=>s+v,0)/n;
    if(a.length&&y<a.at(-1).y-.00001)break;
    a.push({y,r:point[0],slice});
  }
  assert(a.length>=7&&a.length<=18,'杯壁圈数错误 '+a.length);
  const height=a.at(-1).y,base=a[0].y;
  for(let i=0;i<n;i++){
    const j=(i+1)%n,k=[];
    for(let l=0;l<a.length-1;l++){
      const p=a[l],q=a[l+1];
      k.push([p.r,p.slice[i],p.r,p.slice[j]],[q.r,q.slice[i],p.r,p.slice[j]]);
    }
    const last=a.at(-1);
    k.push([last.r,last.slice[i],last.r,last.slice[j]]);
    b.push(k);
  }
  function probe(x,y,z){
    const d=Math.hypot(x,z);
    const cap=Math.max(base-y,y-height);
    if(cap>.12||d>.945)return Math.max(cap,d-.626);
    let t=Math.atan2(z,x);
    if(t<0)t+=2*Math.PI;
    t/=edge;
    const u=Math.floor(t),j=u%n,h=(t-u)*edge;
    const X=Math.sin(edge-h)*iv,Z=Math.sin(h)*iv;
    // 相邻两条截面边与径向竖线的交点界定一块真实三角面。
    let prevY=0,prevR=0,R=0;
    for(let v=0,k=b[j];v<k.length;v++){
      const row=k[v],xa=X/row[0],zb=Z/row[2],radius=1/(xa+zb),e=(xa*row[1]+zb*row[3])*radius;
      if(!v){prevY=e;prevR=radius;}
      if(y<=e&&y>=prevY-1e-9){
        const p=e-prevY;
        R=p>1e-10?prevR+(radius-prevR)*sat((y-prevY)/p):radius;
        break;
      }
      prevR=radius;prevY=e;
    }
    if(!R)R=(y<base?a[0].r:a.at(-1).r)/(X+Z);
    return Math.max(d-R,cap);
  }
  profiles.set(mesh,probe);
  return probe;
}
function shell(actor,mesh){
  const cup=actor.objects[0],V=mesh.P;
  const point=wall(cup.shape),R=cup.transform.r,k=cup.scale*cup.transform.k,c=cup.at;
  const summary=[];
  for(const side of regions(mesh.t)){
    const best={hand:Infinity,sleeve:Infinity,handAt:null,sleeveAt:null};
    for(const region of side){
      let nearest=Infinity,at=-1;
      for(let j=region.begin;j<region.end;j+=3){
        const X=V[j+1]-c[1],Y=V[j+2]-c[2],Z=V[j]-c[0];
        const u=(R[0]*X+R[1]*Y+R[2]*Z)/k,v=(R[3]*X+R[4]*Y+R[5]*Z)/k,w=(R[6]*X+R[7]*Y+R[8]*Z)/k;
        const d=point(u,v,w)*k;
        if(d<nearest){nearest=d;at=j;}
      }
      const key=region.sleeve?'sleeve':'hand';
      if(best[key]>nearest){
        best[key]=nearest;
        best[key+'At']=region.name+'@'+(at-region.begin)/3;
      }
    }
    summary.push(best);
  }
  return summary;
}
function coffeeActor(p,verb,drink,phase,t=4+phase){
  const fp={p,yaw:.413,pitch:-.353};
  const coffee={drink,sips:3,ice:drink==='icedLatte',art:'leaf',roast:'medium',grind:'fine'};
  if(verb==='carry')fp.cup=coffee;
  else fp.work={tool:'use',k:'coffee',cafeJob:{verb},verb,coffee};
  return make(fp,{t,...(verb==='carry'?{}:{action:verb,kind:'use',dur:2,el:phase*2})});
}
const [out,who='cat,polarbear,monkey,chick,porcupine',hzText='48',mode='all']=process.argv.slice(2),hz=Number(hzText);
if(!out||!['all','home','coffee','art'].includes(mode)||!Number.isInteger(hz)||hz<12)throw Error('需要输出目录和至少 12 赫兹');
const ids=who==='all'?Object.keys(P.SPECIES):who.split(',');
const stats={species:ids.length,hz,frames:0,poses:0,transitions:0,tests:{},failures:{},crossings:{}};
let label='';
function check(key,value,lo=-1e6,hi=1e6,detail=''){
  assert(Number.isFinite(value),label+' '+key+' 无效数值');
  const row=stats.tests[key]||={n:0,min:Infinity,max:-Infinity};
  row.n++;
  const mark=label+(detail?' '+detail:'');
  if(row.min>value){row.min=value;row.low=mark;}
  if(row.max<value){row.max=value;row.high=mark;}
  if(value<lo||value>hi){
    const fail=stats.failures[key]||={n:0,cases:[]};
    fail.n++;
    if(fail.cases.length<3)fail.cases.push({at:mark,value,lo,hi});
  }
}
// 实际蒙皮上抽取八圈掌部及四指各六圈，不把输入的法线自证为朝向正确。
function anatomy(m,i,e,scale,prior){
  const side=labels[i],parts=regions(m.t)[i],verts=m.P;
  function rings(part,count,num){
    const at=parts.find(v=>v.name===part).begin;
    const result=[];
    for(let k=0,j=at;k<count;k++){
      const p=[0,0,0];
      for(let q=0;q<num;q++)for(let axis=0;axis<3;axis++)p[axis]+=verts[j++]/num;
      result.push(p);
    }
    return result;
  }
  const palm=rings('paw'+side,8,16);
  const digits=[0,1,2].map(k=>rings('finger'+side+k,6,10));
  const thumb=rings('thumb'+side,6,12),middle=digits[1];
  const radial=unit(sub(digits[2][3],digits[0][3]));
  const info=e?.type||'loose',suffix=side+'/'+info;
  for(const finger of [...digits,thumb]){
    const gap=Math.min(...palm.map(p=>length(sub(p,finger[5]))))/scale;
    check(finger===thumb?'拇指根':'指根',gap,0,.234,suffix);
    for(let j=1;j<6;j++)check('指节',length(sub(finger[j],finger[j-1]))/scale,.001,.178,suffix);
  }
  if(e?.ease===1&&['support','wrap'].includes(e.type)){
    check(info+'指序',dot(e.radial,radial),.97,1.001,suffix);
    check(info+'拇指侧',dot(sub(thumb[4],middle[4]),e.radial)/scale,.042,.36,suffix);
    if(e.up)check('虎口相对',dot(sub(middle[3],thumb[3]),e.up)/scale,.09,.66,suffix);
    if(e.tangent)check('托掌朝上',dot(radial,e.tangent),0,1.001,suffix);
  }
  if(prior){
    const angle=Math.acos(sat(dot(radial,prior.radial),-1,1))*180/Math.PI;
    check('指序转向',angle*hz/96,0,52,suffix);
  }
  return {radial,fingers:[...digits,thumb].map(f=>f[0])};
}
const anchors=new WeakSet();
function coneHandle(shape){
  if(anchors.has(shape))return;
  anchors.add(shape);
  const {P}=shape;
  // 陶把在壳体的最后五圈。两处接脚内外都要有壁厚，不露进滤纸也不悬空。
  for(const first of [P.length-50*3,P.length-10*3])for(let j=first;j<first+10*3;j+=3){
    const y=P[j+1],radius=Math.hypot(P[j],P[j+2]),outer=.228+.3*(y-.096)/.518;
    check('滤杯接脚埋深',outer-radius,.005,.025,j);
    if(y>=.192)check('滤杯内壁余量',radius-(.222+.276*(y-.192)/.442),.006,.061,j);
  }
}
function frame(a,prior,steady=false,compare=false){
  stats.frames++;
  const f=a.frame,m=P.FOLK_BODY.clothPose(f),hand=shell(a,m),c=a.objects[0];
  const rows=[];
  if(compare){pair(a);stats.poses++;}
  if(fine){
    const prefix=a.home?'搪瓷':'咖啡';
    // 包括器具的卷边、釉圈和杯耳。拉花与冲泡另查奶缸、壶、滤杯。
    for(const [index,obj] of a.objects.entries()){
      if(index>0&&(obj.shape.I.length<1200&&a.state!=='art'||!a.home&&!['art','bloom','pour','dilute','steam'].includes(a.state)))continue;
      if(obj.key==='cone')coneHandle(obj.shape);
      const cuts=crossing(m,obj,a.home,index===0);
      for(const [name,hit] of Object.entries(cuts)){
        const key=label.split('/').slice(1,3).join('/')+'/'+name+'/'+index+'/'+obj.shape.I.length/3;
        const row=stats.crossings[key]||={n:0,peak:0};
        row.n++;
        if(hit.count>row.peak)Object.assign(row,{peak:hit.count,where:label+' '+hit.where});
      }
      check(prefix+'袖穿面',cuts.袖?.count||0,0,0,cuts.袖?.where||'');
      for(const type of index?['器柄']:['杯身','杯耳']){
        const v=cuts[type];
        check(prefix+type+'交面',v?.count||0,0,0,v?.where||'');
      }
    }
  }
  for(let i=0;i<2;i++){
    const j=labels[i],skin=hand[i],h=f.holds[i],e=f.rig.holds?.[i];
    if(!h)throw Error(label+' 缺握点 '+j);
    const fore=f.fore[i],wrist=f.wrists[i],elbow=f.elbows[i],scale=f.rig.style.scale;
    const angle=Math.acos(sat(dot(unit(sub(fore,wrist)),unit(sub(wrist,elbow))),-1,1))*180/Math.PI;
    check('腕屈',angle,0,64,j);
    const tag=a.home?'搪瓷杯':'咖啡';
    const pressure=e?.ease===1&&h.type==='support'&&e.curve&&steady;
    check(tag+'袖口',skin.sleeve,0,4,skin.sleeveAt);
    check(tag+'掌指',skin.hand,0,4,skin.handAt);
    if(pressure)check(tag+'托掌贴壁',skin.hand,0,.018,skin.handAt);
    if(compare&&e?.ease===1&&h.type==='wrap'&&(a.home?i===0:i===1&&['carry','sip'].includes(a.state))){
      const touch=measure(m,i,surface(c,a.home?'left':'right'));
      check(tag+'握耳',touch.hand,0,.008,j);
      check(tag+'扣指',touch.digits,0,.012,j);
      check(tag+'扣拇',touch.thumb,0,.019,j);
    }
    const {radial,fingers}=anatomy(m,i,e,scale,prior?.rows[i]);
    rows.push({fore,wrist,elbow,fingers,radial});
    if(!prior)continue;
    const q=prior.rows[i];
    for(const [k,v] of [['手',length(sub(fore,q.fore))],['腕',length(sub(wrist,q.wrist))],['肘',length(sub(elbow,q.elbow))],
                         ['指尖',Math.max(...fingers.map((p,j)=>length(sub(p,q.fingers[j]))))]]){
      check('每秒'+k,v*hz/scale,0,19,j);
      if(prior.state==='sip'&&a.state==='drink')check('续杯'+k,v*hz/scale,0,.616,j);
      if(prior.state!==a.state)check('换握'+k,v*hz/scale,0,8,j);
    }
  }
  if(prior){
    const d=length(sub(c.at,prior.pos))/f.rig.style.scale;
    check('杯子每秒',d*hz,0,13);
    if(prior.state!==a.state){stats.transitions++;check('交接杯体',d*hz,0,2.5);}
  }
  return {rows,state:a.state,pos:c.at};
}
function homeTests(){
  const {P:H,econ,load:init}=require('./isolated-castle.cjs')();
  Object.assign(H.econ,{mine:()=>H.G.pets,ITEMS:{}});
  H.ui={toast(){}};H.save={soon(){}};
  init('js/civ');init('js/hearth');
  const act=H.HEARTH,civ=H.CIV,cam={eye:[1,1,7],yaw:.83,pitch:-.13,fov:1,third:0};
  Object.assign(P,{FORT:H.FORT,CIV:civ,econ:H.econ});
  for(const id of ids)for(const tea of [false,true]){
    const p=pet(id);p.d.id='birch';p.action='fp';p.n={energy:4,thirst:18,fun:29};
    H.G.pets=P.G.pets=[p];
    const f={p,q:{u:1,v:1,z:0},yaw:cam.yaw,pitch:cam.pitch,keys:new Set()};
    econ.hearth={};econ.fort={fuel:76};
    const store=civ.st();Object.assign(store,{water:.36,reserve:0,drunk:0});
    let leaves=1;
    H.econ.count=k=>k==='tea'?leaves:0;
    H.econ.give=(k,n)=>{if(k!=='tea'||n!==-1||!leaves)return false;leaves--;return true;};
    assert(act.start(f,{k:'prop',pr:{id:tea?114:142,do:'drink',at:[1,1,3],...(tea?{activity:'tea'}:{})}},cam));
    let prior,seen=0,down=0;
    const tick=1/hz;
    for(let j=0;j<13*hz;j++){
      act.step(f,tick);
      const h=f.hearth;
      if(!h)break;
      const state=h.state,tm=h.time;
      const cup=h.kind==='drink'&&!['prime','pump'].includes(state);
      assert(cup,id+' 意外动作 '+state);
      if(h.t>=tick){
        const a=make(f,{t:h.t+1,dt:tick});
        a.state=state;a.home=true;label=id+'/'+(tea?'茶':'水')+'/'+state+'/'+tm.toFixed(3);
        prior=frame(a,prior,(state==='sip'||state==='drink')&&h.t-(h.pouredAt??0)>.485,
          j%hz===0||!!prior&&prior.state!==state);
      }
      if((state==='leaves'||state==='cup')&&tm>.719)act.press(f);
      if(state==='drink'&&tm>=(tea||down>0?.551:.001)){
        act.press(f);down++;
      }
      if(state==='sip')seen++;
    }
    assert(seen>=Math.floor(3.8*hz)&&down===3,id+' 连续抿水未完成 '+seen+'/'+down);
    assert(Math.abs(store.drunk-.24)<.000001&&Math.abs(store.water-.12)<.000001,id+' 用水不守恒');
    if(f.hearth)act.stop(f);
  }
}
function coffeeTests(){
  for(const id of ids){
    const p=pet(id);
    if(mode!=='art')for(const drink of ['latte','cappuccino','icedLatte']){
      let prev;
      for(let j=0;j<=hz*2;j++){
        const u=j/(hz*2),v=j===0||j===hz*2?'carry':'sip';
        const a=coffeeActor(p,v,drink,u,2+u*2);
        label=id+'/'+drink+'/'+v+'/'+u.toFixed(3);
        a.state=v;
        prev=frame(a,prev,true,j%hz===0);
      }
    }
    for(const [verb,drink] of [['art','latte'],['art','cappuccino'],['art','icedLatte'],['bloom','filter'],['pour','filter'],['dilute','americano']]){
      if(mode==='art'&&verb!=='art')continue;
      let prev;
      for(let j=0;j<=2*hz;j++){
        const u=j/(2*hz),a=coffeeActor(p,verb,drink,u);
        a.state=verb;
        label=id+'/'+drink+'/'+verb+'/'+u.toFixed(3);
        prev=frame(a,prev,u>.19&&u<.81,j===hz);
      }
    }
  }
}
if(mode!=='home')coffeeTests();
if(fine&&(mode==='coffee'||mode==='all'))assert(stats.tests['滤杯接脚埋深']?.n>=20,'未取到滤杯陶柄的两处接脚');
if(mode!=='coffee'&&mode!=='art')homeTests();
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'contact.json'),JSON.stringify(stats,null,2)+'\n');
console.log(stats.species,stats.frames,stats.poses,stats.transitions);
for(const [k,v] of Object.entries(stats.tests))console.log(k,v.n,round(v.min),round(v.max),v.low,v.high,stats.failures[k]?.n||'ok');
if(Object.keys(stats.failures).length)process.exitCode=1;
