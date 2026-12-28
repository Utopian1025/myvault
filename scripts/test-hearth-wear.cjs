// node scripts/test-hearth-wear.cjs --all --strict
// 以真实换装后的骨架和面片核对足跟、腕口、衣摆、视角和离开后还原。只操作隔离角色。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {R,P,F,names,stations,placement,render,clean}=require('./castle-seat-fixture.cjs');
const {tree,box,query}=require('./nearby-triangles.cjs');
const dense=process.argv.includes('--dense'),strict=process.argv.includes('--strict');
const data={species:0,poses:0,paired:0,heels:0,cuffs:0,lap:0,restores:0,problems:0};
const peak={},errors={},lookup=new WeakMap();
P.save={soon(){}}; // 退出动作只跑内存中的角色变更。
function measure(key,n,label){
  if(!peak[key]||peak[key].n<n)peak[key]={n,label};
}
function problem(kind,label,value){
  data.problems++;
  const row=errors[kind]||={count:0,samples:[]};
  if(row.count++<9)row.samples.push([label,value]);
}
function cuts(t){
  if(lookup.has(t))return lookup.get(t);
  const pieces={};
  for(const side of ['L','R'])for(const part of ['paw','hand','sleeve','foot','shin','thigh'])pieces[part+side]=[];
  const groups=t.slots.map(k=>{
    const side=k.endsWith('L')||/fingerL/.test(k)?'L':'R';
    return /^boot/.test(k)?'foot'+side:/^leg/.test(k)?'shin'+side:/^thigh/.test(k)?'thigh'+side:
      /^sleeve/.test(k)?'sleeve'+side:/^paw/.test(k)?'paw'+side:/^(thumb|finger)/.test(k)?'hand'+side:null;
  });
  for(let i=0;i<t.I.length;i+=3){
    const key=groups[t.muscle[t.I[i]]];
    if(key)pieces[key].push(3*t.I[i],3*t.I[i+1],3*t.I[i+2]);
  }
  lookup.set(t,pieces);return pieces;
}
function shape(mesh,side,channel){
  const {t,P:p}=mesh,steps=cuts(t)[channel+side];
  const pt=i=>[p[i],p[i+1],p[i+2]],faces=[];
  for(let i=0;i<steps.length;i+=3)faces.push(box(pt(steps[i]),pt(steps[i+1]),pt(steps[i+2])));
  return faces;
}
function crosses(mesh,side,a,b){
  const root=tree(shape(mesh,side,a));
  for(const f of shape(mesh,side,b)){
    let overlap=false;
    query(root,f,()=>{overlap=true;});
    if(overlap)return true;
  }
  return false;
}
function closest(mesh,side){
  const {P:p,t}=mesh,lists=cuts(t);
  const points=k=>[...new Set(lists[k+side])];
  const fingers=points('hand').concat(points('paw')),knees=points('thigh').concat(points('shin'));
  let best=Infinity;
  for(const i of fingers)for(const j of knees){
    const d=(p[i]-p[j])**2+(p[i+1]-p[j+1])**2+(p[i+2]-p[j+2])**2;
    if(d<best)best=d;
  }
  return Math.sqrt(best);
}
function sample(a,label,lap){
  const f=a.frame,mesh=f.mesh,t=mesh.t,p=mesh.P;
  assert.equal(f.move.indoorWear,t.outfit);
  assert.equal(t.soles.length,2,label+' 没有左右两脚的实际支撑轮廓');
  assert(!t.slots.some(s=>['scarf','streamer','bag'].includes(s)),label+' 带进了外衣附件');
  for(let i=0;i<2;i++){
    const side=i?'R':'L',tag=label+'/'+side,[lo,hi]=t.soles[i];
    let min=Infinity;
    for(let j=lo;j<hi;j+=3)min=Math.min(min,p[j+2]);
    const gap=Math.abs(min-f.hind[i][2]);
    measure('under',gap,tag);
    if(gap>.00001)problem('支撑点和足底不一致',tag,gap);
    if(!crosses(mesh,side,'shin','foot'))problem('脚掌未与小腿相连',tag,null);
    data.heels++;
    if(!crosses(mesh,side,'sleeve','paw'))problem('手掌未与前臂相连',tag,null);
    data.cuffs++;
    if(lap){
      const space=closest(mesh,side);
      measure('palm',space,tag);
      if(space>.097)problem('掌心悬在裤腿上',tag,space);
      if(crosses(mesh,side,'thigh','hand'))problem('指尖穿入裤腿',tag,space);
      data.lap++;
    }
  }
  data.poses++;
}
function* path(id){
  for(const k of dense?[.111,.334,.481,.604,.779,.956]:[.484])
    yield ['enter',.67*k];
  yield ['seat',1.274];
  if(id===166){
    for(const k of dense?[.211,.402,.59,.84]:[.51])yield ['lie',k*1.04];
    yield ['rest',1.78];yield ['wake',.388];
  }
  if(dense)for(const k of [.08,.311,.588,.851])yield ['rise',.63*k];
}
for(const sp of names){
  const patterns={};
  for(const id of [146,166,144,120]){
    const b=stations.find(x=>x.id===id);
    if(!b)continue;
    const pr=placement(b);
    pr.floor=F.Z[pr.at[2]];
    const spot=pr.sleeper||pr.spot||pr.basin,yaw=Math.atan2(spot.v-pr.at[1],spot.u-pr.at[0]);
    const stand=render(pr,sp,{part:'stand',t:.2,yaw}),original=stand.actor.frame.mesh.t;
    assert.equal(original.outfit,'travel');
    const target=id===146?'travel':id===166?'night':'bath';
    for(const [part,t] of path(id)){
      const {actor,fp}=render(pr,sp,{part,t,yaw});
      const label=[sp,id,part,t].join('/');
      const suit=actor.frame.mesh.t;
      assert.equal(suit.outfit,target,label);
      if(patterns[target])assert.equal(suit,patterns[target],label+' 重复裁衣');
      else patterns[target]=suit;
      if(target==='travel')assert.equal(suit,original,label+' 普通阅读换成了睡衣');
      else{
        assert.notEqual(suit,original,label);
        assert(suit.I.length<original.I.length,label+' 裁片多于旅行装');
        measure(target+'Tris',suit.I.length/3,label);
        sample(actor,label,part==='seat'&&id===166);
      }
      if(part==='seat'||part==='rest'){
        R.pair(actor);data.paired++;
        const {p,q}=fp,at=[q.u,q.v,q.z],role=p.d.species,coat=p.d.coat;
        if(part==='rest')P.HEARTH.stop(fp);
        else{fp.keys.add('jump');P.HEARTH.step(fp,1/60);fp.keys.clear();}
        assert(!fp.hearth,label+' 离开动作后仍在操作');
        assert.deepEqual([q.u,q.v,q.z],at,label+' 离开时改变落脚点');
        assert.equal(p.d.species,role);assert.equal(p.d.coat,coat);
        const released=R.make(fp,{t:7.088},{snap:true});
        const prev=R.pair(released).cloth.t;
        assert.equal(prev,original,label+' 未还原原本旅装');
        data.restores++;
      }
    }
  }
  data.species++;
  if(process.argv.includes('--log'))console.log(clean({sp,data}));
}
console.log(clean({data,peak,errors}));
if(strict)assert.equal(data.problems,0);
