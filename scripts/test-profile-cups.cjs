// node scripts/test-profile-cups.cjs OUT [camel,tiger,snowleopard] [20] [water,tea,latte,cappuccino,icedLatte] [--previous=目录|--match=目录] [--report]
// --cycle 另按连续三口、每口入液量和正式吞咽后的缓降检查。--report 用于记录失败样例。
// 原形、主角头型不能相互替代。直接检验第三人称实际头部与杯沿、握把和液面，
// 重用互动测试中按实际坐标装配和比较两机位对象的工具。厨房的连续结算另由 test-vessel-contact 检查。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {gearCrossing}=require('./vessel-crossings.cjs');
const {P,make,pet,pair,ctx,load}=require('./inspect-traveler.cjs')();
const [out,people='camel,tiger,snowleopard',rate='20',drinks='water,tea,latte,cappuccino,icedLatte']=process.argv.slice(2).filter(a=>!a.startsWith('--'));
fs.mkdirSync(out,{recursive:true});require('node:os').setPriority(16);
const old=process.argv.find(a=>a.startsWith('--previous='))?.slice(11);
const before=process.argv.find(a=>a.startsWith('--match='))?.slice(8);
let ear;
if(old||before){
  const src=old||before,current=P.FOLK_FACES;
  load('folkFaces',src);
  if(old)load('coffeeHands3d',src);
  else{ear=P.FOLK_FACES;P.FOLK_FACES=current;}
}
load('coffee');load('country');load('coffee3d');
P.FORT=require('./isolated-castle.cjs')().P.FORT;
const hz=Number(rate);assert(Number.isFinite(hz)&&hz>=6&&hz<=90,'采样频率不合理');
const rows=[],errors=[],where={},output={frames:0,checks:0,trianglePairs:0,touches:0,pairs:0,cuts:0,anchors:0,maxAnchorShift:0,tracking:0,maxSlip:0};
const near=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2]);
const trace=(label,time,key,data)=>{if(errors.length<48)errors.push({label,time,key,data});};
const cycle=process.argv.includes('--cycle'),dense=process.argv.includes('--contact-sweep');
function test(name,drink,held=3){
  const [id,coat]=name.split('/'),p=pet(id,coat);p.d.id='mist';
  const home=drink==='water'||drink==='tea',hot=drink==='tea';
  const meal=/^(?:applejuice|grapejuice|lavendertea|melonslush)(?:Half)?$/.test(drink);
  if(meal&&held!==3)return;
  const label=name+'/'+drink+(cycle&&!meal?'/'+held:''),seconds=meal?1.457:home?1.368:P.COFFEE.steps.sip[1]/1000,n=Math.ceil(hz*seconds);
  const row={label,frames:0,gripped:0,checks:0,cuts:0,pairs:0,first:null,near:Infinity,far:0};
  rows.push(row);
  let lipOffset;
  const ticks=Array.from({length:n+1},(_,i)=>i);
  if(cycle){
    const points=meal?[.818,.823,.887,.891,.895,.97,1.046,1.053,1.059]:
      home?[.615,.665,.688,.69,.693,.805,.827,.871]:[.42,.431,.441,.526,.612,.711,.718,.729].map(k=>k*seconds);
    if(meal&&dense)for(let ms=823;ms<=1053;ms+=2)points.push(ms/1000);
    for(const t of points)ticks.push(t*n/seconds);
    ticks.sort((a,b)=>a-b);
  }
  for(const i of ticks){
    const u=i/n,t=seconds*u,fp={p,q:{u:19,v:18,z:0,lv:1},yaw:.714,pitch:-.353,keys:new Set()};
    const ps={t:t+2.64,dt:1/hz,ph:0,dur:0,el:0,kind:'hand',action:'hand',tap:1,walking:false,moving:false,walk:0};
    if(meal){
      fp.hearth={kind:'dine',dish:'d_'+drink.replace(/Half$/,''),meal:true,half:drink.endsWith('Half'),pickled:false,
        state:'bite',time:t,t:t+2,yaw:fp.yaw,pitch:fp.pitch,contact:t>=.891};
    }else if(home){
      const contact=t>=(cycle?.69:.68),amount=held-Number(contact);
      const liquid=cycle&&contact?amount+Math.exp(-13*Math.max(0,t-.69)):amount;
      fp.hearth={kind:'drink',state:'sip',time:t,t:2.75+t,owner:p.d.id,yaw:fp.yaw,pitch:fp.pitch,seat:false,
        liquid,amount,oldEnergy:4,oldWater:18,key:hot?'114':'142',pr:{id:hot?114:142,do:'drink',at:[19,18,3]},
        leaf:hot,tea:hot,hot,age:4,contact,need:.08,dry:false,pouredAt:2.708};
    }else{
      const coffee={drink,sips:held,ice:drink==='icedLatte',art:'leaf',roast:'medium',grind:'fine'};
      if(!i||i===n){if(i===n)coffee.sips=held-1;fp.cup=coffee;}
      else{
        fp.work={tool:'use',k:'coffee',cafeJob:{verb:'sip'},verb:'sip',coffee};
        Object.assign(ps,{action:'sip',kind:'use',dur:seconds,el:t});
      }
    }
    const a=make(fp,ps),f=a.frame;
    if(i===0||i===n||i===Math.round(n*.47)||i===Math.round(n*.679)){
      pair(a);row.pairs++;output.pairs++;
    }
    const face=(f.face||=P.FOLK_FACES.pose(p,f.rig.style.width,f.headMove)),head=face.headMesh;
    if(ear&&(i===0||i===n||i===Math.round(.56*n))){
      const prev=ear.pose(p,f.rig.style.width,f.headMove);
      for(const k of ['mouth','nose','chin','head','neck','eye',0,1]){
        const shift=typeof k==='number'?near(prev.eyes[k],face.eyes[k]):near(prev[k],face[k]);
        output.maxAnchorShift=Math.max(output.maxAnchorShift,shift);
        if(!(shift<=1e-9))trace(label,t,'面部锚点变化 '+k,shift);
        output.anchors++;
      }
    }
    const data=head.P,pos=new Float32Array(data.length);
    let x=Infinity,X=-Infinity,y=Infinity,Y=-Infinity,z=Infinity,Z=-Infinity;
    for(let j=0;j<data.length;j+=3){
      const u=data[j],v=data[j+1],w=data[j+2];
      pos[j]=v;pos[j+1]=w;pos[j+2]=u;
      x=Math.min(x,u);y=Math.min(y,v);z=Math.min(z,w);
      X=Math.max(X,u);Y=Math.max(Y,v);Z=Math.max(Z,w);
    }
    const shell={at:[0,0,0],transform:{k:1,r:[1,0,0,0,1,0,0,0,1]},shape:{P:pos,I:head.t.I},scale:1};
    if((a.taste||0)>=.99){
      const distance=near(f.mouth,a.tastePoint);
      if(!Number.isFinite(distance)||Math.abs(distance-a.toMouth)>1e-5)trace(label,t,'杯沿位置',distance);
      if(meal&&t>=.823-1e-7&&t<=1.053+1e-7){
        // 托杯时手腕继续转，接触点仍留在唇边，门牙等突起也不能从瓷面中切过去。
        const offset=f.mouth.map((x,k)=>x-a.tastePoint[k]);
        if(lipOffset){
          const shift=near(lipOffset,offset);
          output.tracking++;output.maxSlip=Math.max(output.maxSlip,shift);
          if(shift>.012)trace(label,t,'啜饮突然移位',shift);
        }
        lipOffset=offset;
      }
      row.near=Math.min(row.near,distance);row.far=Math.max(row.far,distance);row.gripped++;output.touches++;
    }
    assert(a.objects.length,'缺杯 '+label);
    for(const [index,obj] of a.objects.entries()){
      const item=obj.key||String(index)+'-'+obj.shape.I.length/3;
      if(/^(?:mist|bubble|ripple|steam)/.test(obj.key))continue;
      row.checks++;output.checks++;
      const {r,k,sx=1,sz=1}=obj.transform,V=obj.shape.P,l=obj.scale*k;
      let u=Infinity,U=-Infinity,v=u,VV=U,w=u,W=U;
      for(let j=0;j<V.length;j+=3){
        const i0=V[j]*l*sx,i1=V[j+1]*l,i2=V[j+2]*l*sz;
        const h=obj.at[0]+i0*r[2]+i1*r[5]+i2*r[8],p=obj.at[1]+i0*r[0]+i1*r[3]+i2*r[6],q=obj.at[2]+i0*r[1]+i1*r[4]+i2*r[7];
        u=Math.min(u,h);U=Math.max(U,h);v=Math.min(v,p);VV=Math.max(VV,p);w=Math.min(w,q);W=Math.max(W,q);
      }
      if(U<x||u>X||VV<y||v>Y||W<z||w>Z)continue;
      output.trianglePairs++;
      const cuts=gearCrossing(shell,obj);
      if(!cuts.count)continue;
      output.cuts++;row.cuts++;
      const slot=where[item]||={hits:0,worst:0,label};
      slot.hits++;
      if(cuts.count>slot.worst){
        const j=3*Number(cuts.where.split('×')[0]);
        const ids=[...head.t.I.slice(j,j+3)],coords=ids.map(k=>[...data.subarray(k*3,k*3+3)]);
        Object.assign(slot,{label,time:t,worst:cuts.count,where:cuts.where,lip:Math.min(...coords.map(v=>near(v,f.mouth))),
          nose:Math.min(...coords.map(v=>near(v,f.nose))),eye:Math.min(...coords.map(v=>near(v,f.eye))),coords,index,at:obj.at,nV:obj.shape.P.length/3,nF:obj.shape.I.length/3,rest:ids.map(i=>[...head.t.P.slice(i*3,i*3+3)]),mouth:f.mouth,nose0:f.nose,keys:a.objects.map(m=>[m.key,m.shape.I.length/3])});
      }
      if(!row.first){row.first={t,key:item,hits:cuts.count};trace(label,t,'杯面与头',row.first);}
    }
    row.frames++;output.frames++;
  }
  if(!row.gripped||row.far>.04)trace(label,null,'缺少啜饮或距离过大',row.far);
}
for(const who of people==='all'?Object.keys(P.SPECIES):people.split(','))for(const drink of drinks.split(',')){for(const held of cycle?[3,2,1]:[3])test(who,drink,held);global.gc?.();}
fs.writeFileSync(path.join(out,'contacts.json'),JSON.stringify({hz,output,errors,where,rows},null,2));
console.log(JSON.stringify({output,errors:errors.length,first:errors[0],keys:Object.keys(where)}));
if(!process.argv.includes('--report')&&errors.length)process.exitCode=1;
