// node scripts/test-tool-holds.cjs [--dense]
// 直接检查正式场景的握点、扭转和装配。测量器具的三角面，不把手腕目标误当作器具表面。
'use strict';
const assert=require('node:assert/strict');
require('node:os').setPriority(16);
const F=require('./inspect-traveler.cjs')(),{P,T,ctx,make,pet,step}=F;
require('./load-landscapes.cjs')(ctx);
const {FIELDWORK:field,FIELD_ART:art,DEST:D}=P;
const state={id:'',fieldwork:{}};
P.econ.E=()=>state;P.G.save={econ:state,settings:{}};P.isle={dest:()=>state.id};
const K=2.83/1.155,X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a,s)=>a.map(x=>x*s),len=a=>Math.hypot(...a),unit=a=>mul(a,1/len(a));
const near=(a,b,r,message)=>assert(len(sub(a,b))<r,message+' '+a+' vs '+b);
const round=x=>+x.toFixed(6);
const dense=process.argv.includes('--dense');
const tally={traces:0,hands:0,types:{},samples:0,projected:0,stations:0,fixtures:0,world:0};
const record={},faults={};
function check(ok,label,sample){
  if(ok)return;
  const e=faults[label]||={count:0,samples:[]};
  e.count++;if(e.samples.length<4)e.samples.push(sample);
}
function high(tag,value){
  record[tag]=Math.max(record[tag]||0,value);
}
function metadata(s,label){
  tally.traces++;
  const {grips,holds,pair,items}=s;
  assert(pair>=0&&pair<=1,label+' 协同开合权重');
  if(pair>0)assert(grips.every(Boolean),label+' 只伸出单手时不能错把另一手固定');
  for(const item of items)if(item.hand!=null)assert(item.hand===0||item.hand===1,label+' 道具没有指定正确的手');
  assert(grips.length===2&&holds.length===2,label);
  const vector=v=>v&&v.length===3&&v.every(Number.isFinite);
  for(const [i,h] of holds.entries()){
    assert.equal(!!grips[i],!!h,label+' 握法和握点须成对出现');
    if(!h)continue;
    tally.hands++;tally.types[h.type]=(tally.types[h.type]||0)+1;
    assert(vector(grips[i])&&['pinch','wrap','support','loose','flat'].includes(h.type),label);
    assert(h.close>=0&&h.close<=1,label+' 闭合量');
    for(const v of [h.axis,h.normal])if(v)assert(vector(v)&&Math.abs(1-len(v))<1e-6,label+' 方向未归一化');
    if(h.type!=='loose')assert(h.normal,label+' 缺少掌向');
    if(h.type==='wrap'||h.type==='pinch'){
      assert(h.axis&&h.radius>0&&Number.isFinite(h.radius),label+' 柄轴或半径');
      assert(Math.abs(dot(h.axis,h.normal))<1e-6,label+' 手掌沿柄滑向端部');
    }
  }
  return s;
}
function distance(pt,shape){
  const {P:p,I}=shape;
  let best=Infinity;
  const at=i=>sub([p[i*3],p[i*3+1],p[i*3+2]],pt);
  function edge(a,b){
    const ab=sub(b,a),t=Math.max(0,Math.min(1,-dot(a,ab)/(dot(ab,ab)||1)));
    best=Math.min(best,Math.hypot(a[0]+ab[0]*t,a[1]+ab[1]*t,a[2]+ab[2]*t));
  }
  for(let j=0;j<I.length;j+=3){
    const A=at(I[j]),B=at(I[j+1]),C=at(I[j+2]);
    if(A.some((v,k)=>Math.min(v,B[k],C[k])>best||Math.max(v,B[k],C[k])< -best))continue;
    const e=sub(B,A),f=sub(C,A);
    const a=dot(e,e),b=dot(e,f),c=dot(f,f),d=-dot(A,e),g=-dot(A,f),den=a*c-b*b;
    if(den>1e-18){
      const u=(c*d-b*g)/den,v=(a*g-b*d)/den;
      if(u>=0&&v>=0&&u+v<=1){
        best=Math.min(best,Math.hypot(...A.map((q,i)=>q+e[i]*u+f[i]*v)));
        continue;
      }
    }
    edge(A,B);edge(B,C);edge(C,A);
  }
  return best;
}
// 器具自身坐标与角色模型坐标分开。前者右、上、前，后者前、右、上。
function inverse(f,v){
  const r=f.r;
  return [dot(v,r),dot(v,r.slice(3)),dot(v,r.slice(6))];
}
function contact(s,i,key,opts={}){
  const item=key===true?s.items[0]:s.items.findLast(o=>o.key===key);
  const label=String(key)+'/'+i;
  assert(item,'漏画 '+label);
  const {f,shape}=item,h=s.holds[i];
  const grip=opts.shift?sub(s.grips[i],opts.shift):s.grips[i];
  const g=mul(inverse(f,sub(grip,f.p)),1/f.k);
  if(opts.axis)near(inverse(f,h.axis),unit(opts.axis),.00001,label+' 掌轴');
  if(opts.center)near(g,opts.center,.0001,label+' 掌心');
  if(opts.type)assert.equal(h.type,opts.type,label);
  if(opts.radius)assert(Math.abs(h.radius-f.k*opts.radius)<1e-7,label+' 柄半径缩放');
  if(opts.normal)near(inverse(f,h.normal),unit(opts.normal),.00001,label+' 掌向');
  const d=distance(g,shape);
  tally.samples++;
  if(h.type==='support'||h.type==='flat'){
    high('surface',d);
    check(d<(opts.eps??.003),'托点离开器壁',[label,g,round(d)]);
  }else{
    const r=h.radius/f.k;
    check(d<=r+.006,'握柄与掌不相交',[label,g,round(d),round(r)]);
    if(opts.solid)check(d>(key==='can'?.57:.79)*r,'握点偏离柄轴',[label,g,round(d),round(r)]);
  }
  return g;
}
const common={action:'hand',kind:'hand',ph:1.08,dur:1,el:0,t:1,walk:0};
const run=(action,u,fp={},other={},inverse=null,body={})=>metadata(T.kit(
  {...common,action,el:u,t:1+u,...other},fp,inverse,body),action+'/'+u);
const grid=dense?Array.from({length:91},(_,i)=>i/90):[0,.108,.232,.334,.487,.528,.682,.742,.953,1];
const handle=(axis,r,center)=>({axis,radius:r,center,type:'wrap',solid:true});
const sideEar=(r,a,y)=>handle(Y,.059,[-r*Math.cos(a),y,-r*Math.sin(a)]);
const trayEar=sideEar(.987,.593,-.033),jarEar=sideEar(.58,.11,-.048);
// 提杯前两手各自取物，倾倒时才随瓶口一起校正，离开后逐渐分手。
function ease(u,a,b){const t=Math.max(0,Math.min(1,(u-a)/(b-a)));return t*t*(3-2*t);}
function workingPair(action,u,joint){
  const step=(a,b)=>ease(u,a,b);
  if(['pick','fruit','nest'].includes(action))return step(.458,.638)*(1-step(.829,.926));
  if(!['milk','hive'].includes(action))return Number(joint);
  return (action==='milk'?step(.328,.478):step(.174,.378))*(1-step(.76,.917));
}
for(const action of ['rod','fish','retract','water','can','worm','compost','mixGrounds','spreadGrounds','fleece','milk','hive','pick','seed','sow','nest','fruit','wheat','feed','eat','wood','snack']){
  for(const u of grid){
    const fp={p:{fpFood:'apple'},fish:{ph:'reel',t0:810},wood:action==='wood'?5:0};
    // 最后一枚可见样本取在收线结束前 0.1 ms。另在结束点验证退场，不能让隐去的器具挂在空手上。
    const dt=u*.4239/.424;
    const s=run(action,u,fp,action==='retract'?{winding:true,lineOut:1-dt*dt*(3-2*dt)}:{});
    if(action==='retract'&&u===1){
      const empty=run(action,u,fp,{winding:true,lineOut:0,lineGrip:1});
      assert(!empty.tip&&!empty.items.length,'竿已经收好却还在显示');
    }
    const joint=['rod','fish','retract','water','can','wheat','feed','eat','wood','snack'].includes(action);
    const pair=workingPair(action,u,joint);
    assert.equal(s.pair,pair,action+' 左右手共用位移错误');
    for(const o of s.items){
      const left=['pouch','basket','pail','hive','milk','wool'].includes(o.key);
      if(left||joint||o.key==='fleece'||o.key==='dipper')assert.equal(o.hand,Number(!left),action+' 道具跟错手 '+o.key);
    }
    const item=(i,key,options)=>contact(s,i,key,options);
    if(['rod','fish','retract'].includes(action)){
      item(1,'rod',handle(Y,.099,[0,0,0]));
      item(0,'handle',handle(Z,.058,[-.211,0,-.394]));
      const r=s.items[0].f;
      near(inverse(r,s.holds[0].normal),unit([1,.31,0]),1e-6,'卷线盘把左腕拧过整周');
      assert.equal(!!s.tip,action!=='retract');
    }else if(['water','can'].includes(action)){
      item(1,'can',handle(Y,.102,[0,0,0]));
      item(0,'can',{type:'support',normal:Y});
    }else if(['worm','compost','mixGrounds','spreadGrounds'].includes(action)){
      item(1,'trowel',handle(Y,.115,[0,0,0]));
      if(action==='worm')item(0,'pail',{type:'wrap',radius:.04});
    }else if(['milk','hive'].includes(action)){
      item(0,action,jarEar);
      if(action==='milk')item(1,'cup',handle(Y,.052,[.574,0,0]));
      else item(1,'dipper',handle([-1,0,0],.049,[.365,0,0]));
    }else if(['fleece','nest','pick','fruit'].includes(action)){
      item(0,'basket',trayEar);
      if(action==='fleece')item(1,'fleece',handle(Y,.079,[0,-.562,0]));
      else if(u>.337){
        // 掌垫托点进入果物 .056。过篮沿后由左手接住，右手沿原托点的退让弧松开。
        const key=action==='pick'?'carrot':action==='fruit'?'apple':'egg';
        const part=s.items.findLast(o=>o.key===key);
        assert.equal(part.hand,Number(u<.704),action+' 交给提篮的时机');
        const open=ease(u,.667,.774),release=ease(u,.798,.911);
        const retreat=[.539*open+.41*release+2.925*ease(u,.813,1),.742*open+.6*release,-.061*open-.191*release];
        item(1,key,{type:'support',normal:[-1,.36,.24],shift:add(retreat,mul(s.holds[1].normal,.056))});
      }
    }else if(['sow','seed'].includes(action))item(0,'pouch');
    else if(s.items.length)for(const i of [0,1])item(i,true);
  }
}
for(const count of [2,19,34])for(const i of [0,1])contact(run('wood',.49,{wood:count}),i,true);
const foods=[...P.LIFE.CROPS_IDS,'apple','pear','peach','henegg','honeyjar','freshmilk','d_milkbread','d_onigiri','biscuit','jerky','d_carrotsoup','d_pancake','applejuice','d_flowerjelly'];
for(const fpFood of foods){
  const s=run('eat',.436,{p:{fpFood}});
  for(const i of [0,1])contact(s,i,true,{type:'support',eps:.00001});
}
for(const seed of ['glowshroom','mossball','carrot'])for(const action of ['water','pollinate','pick','sow']){
  const work={seed,k:'flower',target:[0,0,0]};
  const s=run(action,action==='pick'?.691:.582,{work});
  assert.equal(s.pair,0,'花房护苗的手不能带着另一手的工具移动');
  if(action==='water')contact(s,1,'can',handle(Y,.102,[0,0,0]));
  else if(action==='pollinate')contact(s,1,'filbert',handle(Y,.071,[0,0,0]));
  else{
    // 播种和采摘共用硬篮。左右手分别落在外侧提耳和采摘夹木柄。
    contact(s,0,'basket',trayEar);
    contact(s,1,'pickerGrip',handle(Y,.071,[0,0,0]));
  }
}


// 固定器物按实际朝向变换。压杆和泵柄用同一铰链两点求方向，不能仅更新位置。
function frame(id,site,scale){
  const stand=P.COUNTRY3D.leverStand(site);
  const {u,v,x=stand?.u??u+2.15,y=stand?.v??v}=site;
  const floor=D.surfZ(id,u,v);
  const rig={origin:[x,y,D.surfZ(id,x,y)],yaw:stand?.yaw??Math.atan2(v-y,u-x)};
  const layout=P.EQUIPMENT.layout(rig,[1.43,0,3.56],scale);
  const project=q=>layout.inverse([u+q[0],v+q[1],floor+q[2]]);
  return {inverse:layout.inverse,project};
}
for(const [id,action] of [['garden','pump'],['orchard','press'],['farm','grind']]){
  const site=P.COUNTRY3D.sites(id).find(s=>s.kind===({grind:'mill',pump:'pump',press:'press'})[action]);
  assert(site,action+' 缺失工位');
  for(const u of [.263,.315,.372,.521,.681,.726])for(const scale of [.464,.571]){
    const {inverse,project}=frame(id,site,scale);
    const s=run(action,u,{work:{site}}, {},inverse,{scale});
    const i=action==='pump'?0:1;
    let grip,pivot;
    if(action==='pump'){
      grip=P.COUNTRY3D.pumpGrip(u);pivot=add(grip,X);
      near(s.grips[1],project(P.COUNTRY3D.pumpRest),.00001,'水泵扶杆');
    }else if(action==='press'){
      grip=P.COUNTRY3D.pressGrip(u);pivot=add(grip,Y);
      near(s.grips[0],project(P.COUNTRY3D.pressRest),.00001,'果汁机扶杆');
    }else{
      const m=P.COUNTRY3D.millPose(u);
      grip=m.right;pivot=add(grip,Z);
    }
    near(s.grips[i],project(grip),.00001,action+' 动件错位');
    near(s.holds[i].axis,unit(sub(project(pivot),project(grip))),.00001,action+' 动件方向');
    assert(Math.abs(s.holds[i].radius*scale-(action==='grind'?.037:.044)*K)<1e-6);
  }
}
const now=1797764545000,jobs=[];
for(const id of Object.keys(field.book)){
  let before=field.make(id,now,'summer',.327);
  const sites=field.sites(id);
  for(let j=0;j<48&&!before.done;j++){
    const site=sites[field.guide(id,before)],after=field.resolve(site,before,now).s;
    jobs.push({id,k:'field',site,a:before.a,after,load:before.load,step:1,hit:.579,verb:'field'});
    before=after;
  }
  assert(before.done,id+' 账本未走完');
  if(id==='snow'){
    const site=sites[2];
    jobs.push({site,id,k:'field',step:1,verb:'field',drinking:true,hit:.731,a:before.a,load:0,after:field.resolve(site,before,now).s});
  }
}
const stations=new Set(),parts=new Set();
for(const job of jobs){
  const {site,id}=job,k=site.kind,scale=.561;
  const {inverse,project}=frame(id,site,scale);
  stations.add(id+'/'+site.i);
  for(const u of dense?grid:[0,.171,.329,.486,.561,.635,.697,.743,.956,1]){
    const s=run('field',u,{work:job},{},inverse,{scale});
    const shape=s.items.find(o=>o.key==='dryPail'||o.key==='dryJug');
    if(shape){
      assert.equal(shape.hand,0,'接水时桶壶应随左手');
      contact(s,0,shape.key,{type:'wrap',radius:shape.key==='dryPail'?.04:.049});
      if(u>=.317&&u<=.713&&s.holds[1]?.type==='support')contact(s,1,shape.key,{type:'support'});
    }
    if(k==='stove'&&job.drinking){
      assert.equal(s.items.find(o=>o.key==='fieldTea').hand,0,'雪茶的左手托杯');
      if(u>=.146&&u<=.336)assert.equal(s.pair,0,'按下阀钮仍被杯耳牵住');
      const press=ease(u,.033,.146)*(1-ease(u,.336,.431));
      assert.equal(s.pair,(1-press)*ease(u,.004,.114)*(1-ease(u,.852,.987)),'雪茶按阀、接杯、收手协同错误');
      contact(s,0,'fieldTea',{type:'support'});
      if(u>=.431)contact(s,1,'fieldTea',handle([.238,1,0],.0382,[.5104,-.012,0]));
      if(u>=.146&&u<=.336)near(s.grips[1],project(art.grip(job,u,1)),.00001,'茶阀错位');
    }
    if(['mill','rain','pipe','windmill','flag','screen','star','moon','sun'].includes(k)&&u>=.231&&u<=.751){
      const a=project(art.grip(job,u,1)),b=project(art.grip(job,u,-1));
      near(s.grips[1],a,.00001,'站点右手 '+id+'/'+k);
      if(['flag','pipe','windmill'].includes(k)){
        near(s.holds[1].axis,unit(sub(b,a)),.00001,'双端器物轴向 '+k);
        if(!job.load)near(s.holds[0].axis,unit(sub(a,b)),.00001,'双端器物轴向 '+k);
      }
    }
  }
  for(const count of [1,2,3]){
    const item=T.fieldKit(id,count);
    if(!item||parts.has(item))continue;
    const s=run('hand',.683,{}, {item,id,load:count,walk:.762,ph:1.617,dur:0});
    const key=id==='savanna'?'dryJug':item;
    parts.add(key);
    contact(s,0,key);
    assert.equal(s.holds[1],null,'单手持物时另手应空闲');
  }
}
// 旧岛的花粉囊、孢子包都已留在谷内。走路时不再空握，按下 E 才从实际工作位取刷、木销或槌。
const underground=require('./test-depth-craft.cjs')(field),deep=require('./depth-pose-fixture.cjs')();
const routes={meadow:['scent','brush'],undergrove:['spawnCap','dibber'],cave:['strike','mallet']};
tally.islandStations=stations.size;
assert.equal(tally.islandStations,33);
tally.depthWalk=tally.depthActions=tally.depthImpact=0;
for(const [id,room] of Object.entries(underground.rooms)){
  const [verb,tool]=routes[id];
  for(const load of [1,2,3]){
    const item=T.fieldKit(id,load);
    assert.equal(item,null,id+' 行走时仍携带旧版野外工具');
    const s=run('hand',.683,{}, {item,id,load,walk:.762,ph:1.617,dur:0});
    assert(s.holds.every(h=>!h),id+' 手艺结束后仍在空握');
    tally.depthWalk++;
  }
  for(const site of field.pieces(id)){
    const {q,choice}=underground.point(id,site.i);
    const P=underground.mesh(room.base,site.i),I=Array.from({length:P.length/3},(_,j)=>j);
    assert(P.length>0&&choice.verb===verb,id+' 谷内手艺缺实物或动词');
    const key=verb+site.i,job=deep.jobs.get(key);
    assert.equal(job?.L?.id,field.chambers[id].id,key+' 找不到真实工位');
    near(job.choice.site.hit,choice.site.hit,.00001,key+' 跨层工作目标漂移');
    for(const who of dense?Object.keys(deep.P.SPECIES):['cat','chick','brownbear']){
      const pet=deep.pet(who);
      const samples=dense&&who==='cat'?Array.from({length:97},(_,j)=>j):[0,23,30,46,58,69,80,96];
      for(const step of samples){
        const t=step/96,{a,fp}=deep.pose(who,key,t,{p:pet});
        const h=a.fieldTool,tag=who+'/'+key+'/'+step;
        near([fp.q.u,fp.q.v,fp.q.z],[q.u,q.v,q.z],.00001,tag+' 工位脚下和实景不一致');
        assert.equal(h.tool,tool,tag+' 装错工具');
        assert(h.shaft>0&&h.radius>0&&h.axis.every(Number.isFinite),tag+' 柄轴无效');
        if(h.active){
          high('depthTip',h.tipGap);
          assert(h.tipGap<.004,tag+' 工具没有跟上操作轨迹 '+h.tipGap);
          near(h.grip,a.frame.fore[1],.004,tag+' 握柄与掌心分离');
        }
        if(step===46){
          const target=choice.site.hit;
          assert(distance(target,{P,I})<.00001,tag+' 工作面脱离实物');
          near(h.bottom,target,.015,tag+' 落点和受击面错位');
          const m=new deep.P.g3.Mesh();
          deep.P.DEPTH_HANDS.draw(m,a);
          assert(m.p.length&&m.p.every(Number.isFinite),tag+' 器具没送显');
          const converted=m.p.map((v,j)=>j%3===2?v:v*K),end=target.map((v,j)=>j===2?v:v*K);
          const d=distance(end,{P:converted,I:Array.from({length:converted.length/3},(_,i)=>i)});
          high('depthImpactSurface',d);
          assert(d<.074,tag+' 实物工作端悬空 '+d);
          tally.depthImpact++;
        }
        tally.depthActions++;tally.samples++;
      }
    }
    stations.add(id+'/'+site.i);
  }
}
tally.depthStations=stations.size-tally.islandStations;
tally.stations=stations.size;
assert.equal(tally.depthStations,9);assert.equal(tally.depthWalk,9);
assert.equal(tally.depthImpact,9*(dense?Object.keys(deep.P.SPECIES).length:3));
assert(tally.stations===42);
for(const key of ['fieldNut','fieldBough','fieldCone','fieldBlend','fieldLine','fieldReeds','dryPail','dryJug','pouch'])assert(parts.has(key),key+' 未作步行验证');
for(let variant=0;variant<7;variant++)for(const sign of [-1,1]){
  const twig={variant,id:'forest',sp:'birch',center:[0,0,0],points:[[0,0,0],[.241*sign,.02,.01],[.883*sign,0,.056]],dur:1000,t0:0,hit:.399};
  const s=run('hand',0,{twig},{lifting:true,t:.755},p=>p);
  const {points,kind}=P.WILDLANDS.twigForm(variant);
  assert.equal(kind,variant);
  for(const i of [0,1]){
    const p=contact(s,i,'birchTwig',{type:'wrap',solid:true});
    const k=p[0]<points[1][0]?0:1;
    const d=unit(sub(points[k+1],points[k]));
    near(inverse(s.items[0].f,s.holds[i].axis),mul(d,i?-sign:sign),1e-6,'枝梢方向');
  }
}


// 取正式静态和活动件的拾取号，反变换全部三角面。按压落在外表，包握落在实物内部。
const found=new Set();
for(const source of jobs){
  const {id,site}=source,k=site.kind;
  if(!['mill','rain','pipe','windmill','flag','screen','star','moon','sun'].includes(k)||found.has(k))continue;
  found.add(k);
  const job={...source,load:0},scale=.554,{inverse}=frame(id,site,scale);
  state.id=id;state.fieldwork={[id]:job.after};
  const floor=(x,y)=>D.surfZ(id,x,y);
  const mesh=m=>{
    const p=[];
    for(let j=0;j<m.m.length;j++)if(Math.floor(m.m[j]/32)===site.pk)p.push(...inverse(m.p.slice(j*3,j*3+3)));
    return p;
  };
  const fixed=new P.g3.Mesh();
  art.build(fixed,id,floor,{t:1.34});
  const base=mesh(fixed);
  for(const u of [.245,.338,.48,.63,.701]){
    const s=run('field',u,{work:job},{},inverse,{scale});
    const m=new P.g3.Mesh();
    art.moving(m,id,floor,{player:site,t:1.34,work:job,progress:u});
    const positions=base.concat(mesh(m)),I=Array.from({length:positions.length/3},(_,j)=>j);
    assert(I.length>0,id+' 工具未送显');
    for(const i of [0,1]){
      const h=s.holds[i],d=distance(s.grips[i],{P:positions,I})*scale;
      if(h.type==='flat'){
        high('stationSurface',d);
        check(d<.001,'工作面偏差',[id,k,i,u,d]);
      }else check(h.type==='wrap'&&d<=h.radius*scale+.001,'柄未到位',[id,k,i,u,d,h.type]);
      tally.fixtures++;
    }
  }
}
assert.equal(found.size,9);
state.id=null;state.fieldwork={};


// 随身杯和工作台共用一副杯具。冰杯没有杯耳，两侧均用掌面扶持。
// 在烧成的杯耳上取直段两端的实物截面。中心线与杯腹中面的交点应在掌心。
// 此处不读控制器交出的握点、半径和掌轴，免得握点、手一起偏离实物也通过。
function cupSection({P}){
  const groups=new Map();
  for(let j=0;j<P.length;j+=3){
    const x=P[j],y=P[j+1],z=P[j+2];
    if(x<.751||Math.abs(y)>.31)continue;
    const key=y.toFixed(5);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push([x,y,z]);
  }
  const rows=[...groups.values()].filter(row=>row.length>=8);
  assert.equal(rows.length,2,'咖啡杯耳缺直段');
  const centers=rows.map(row=>mul(row.reduce(add,[0,0,0]),1/row.length));
  const radius=len(sub(rows[0][0],centers[0]));
  for(const [j,row] of rows.entries())for(const p of row)
    assert(Math.abs(radius-len(sub(p,centers[j])))<1e-7,'杯耳截面扭曲');
  const [lo,hi]=centers.sort((a,b)=>a[1]-b[1]);
  assert(lo[1]<-.2&&hi[1]>.2,'握持位置没有给三指留出余量');
  const axis=unit(sub(hi,lo)),center=add(lo,mul(axis,-lo[1]/axis[1]));
  return handle(axis,radius,center);
}
let latteSection;
for(const drink of ['latte','espresso','cappuccino','icedLatte'])for(const u of [.183,.439,.688,.791]){
  const fp={p:pet('cat'),work:{coffee:{drink,sips:3},verb:'sip'}};
  const s=run('sip',u,fp,{coffee:true});
  contact(s,0,true,{type:'support'});
  if(drink==='icedLatte')contact(s,1,true,{type:'support'});
  else{
    const section=cupSection(s.items[0].shape);
    contact(s,1,true,section);
    if(drink==='latte')latteSection=section;
  }
}
// 在正式装配中旁听原始机械点。用最终提交的器具中心和局部平移回推真实触点。
// 这样可分辨「控制器自己报告无误差」和「手与工具被一起移动」。
const assemble=T.kit,raw={};
T.kit=(...args)=>(raw.value=assemble(...args));
function paired(label,species,u,a,expected){
  const trace=raw.value,name=label+'/'+species+'/'+u;
  assert(trace&&a.actualGrips,name+' 未装配');
  metadata(trace,name);
  for(const i of [0,1]){
    const key=expected[i];
    if(!key)continue;
    const p=trace.grips[i],g=a.actualGrips[i],f=a.frame;
    const o=key===true?a.objects[0]:a.objects.findLast(o=>o.key===key);
    assert(p&&g&&o,name+' '+key+' 缺失器具或触点');
    const d=sub(p,o.transform.p);
    const surface=add(o.at,mul([d[2],d[0],d[1]],o.scale));
    const difference=len(sub(surface,g)),separation=len(sub(g,f.fore[i]));
    const over=len(sub(surface,f.shoulders[i]))-f.reach[i];
    for(const [id,err] of Object.entries({difference,separation,over})){
      high(id,err);
      check(err<.004,id,[name,i,key,round(err)]);
    }
    tally.projected++;
  }
  tally.world++;
}
const lines={rod:['handle','rod'],water:['can','can'],can:['can','can'],fleece:['basket','fleece'],milk:['milk','cup'],hive:['hive','dipper'],
  carry:[true,true],sip:[true,true],seed:['pouch'],sow:['pouch'],pick:['basket','carrot'],nest:['basket','egg'],wheat:['wheat','wheat'],
  feed:['feed','feed'],wood:[true,true],worm:['pail','trowel'],eat:[true,true],fruit:['basket','apple']};
const stride=dense?[.232,.326,.411,.475,.536,.578,.622,.686,.718,.751,.827]:[.336,.578,.718];
const pool=dense?jobs.filter(j=>art.waterMotion(j,.54).moving||art.waterMotion(j,.54).take||j.drinking):
  ['pool','bucket','reed','stove'].map(key=>jobs.find(j=>j.site.kind===key&&(art.waterMotion(j,.54).moving||art.waterMotion(j,.54).take||j.drinking)));
assert(pool.every(Boolean));
for(const species of Object.keys(P.SPECIES)){
  const player=pet(species);
  state.id=null;
  for(const [action,objects] of Object.entries(lines))for(const u of stride){
    if(['pick','nest','fruit'].includes(action)&&(u<.337||u>.777))continue;
    raw.value=null;
    const {a}=step(species,action,.5+u,u,{p:player});
    paired(action,species,u,a,objects);
  }
  for(const work of pool){
    const {id,site,drinking}=work,{x,y,u:su,v:sv}=site;
    state.id=id;
    const fp={p:player,work,q:{u:x,v:y,z:D.surfZ(id,x,y),lv:1},yaw:Math.atan2(sv-y,su-x),pitch:-.795};
    for(const u of dense?[.325,.436,.536,.584,.616,.703]:[.325,.536,.703]){
      raw.value=null;
      const a=make(fp,{kind:'use',t:1+u,el:u,dur:1},{id});
      const key=drinking?'fieldTea':id==='savanna'?'dryJug':'dryPail';
      paired(id+'/'+site.kind,species,u,a,[key,drinking&&u<.431?null:key]);
    }
  }
}

// 取游戏自动前往给出的首个落脚候选。仅考验手和随手器物，路径规划与碰撞系统另测。
const country=[
  ['farm','wheat','wheat',3.55,Math.PI/2,1.65,['wheat','wheat']],
  ['pasture','trough','feed',2.88,-2.304,2.245,['feed','feed']],
  ['pasture','trough','milk',2.88,-2.304,2.245,['milk','cup']],
  ['pasture','fleece','fleece',2.75,-.272,3.01,['basket','fleece']],
  // 菜园现场为两手握横把长铲，脱离工位的手铲和桶已在器具坐标测试单独覆盖。
  ...['worm','compost','mixGrounds','mixLitter','spreadGrounds'].map(action=>
    ['garden','compost',action,2.42,Math.PI/2,1.77,['gardenSpade','gardenSpade']])
];
for(const who of Object.keys(P.SPECIES)){
  const p=pet(who);
  for(const [id,kind,action,r,t,h,parts] of country){
    const site=P.COUNTRY3D.sites(id).find(o=>o.kind===kind);
    const x=site.u+Math.cos(t)*r,y=site.v+Math.sin(t)*r;
    const z=D.surfZ(id,x,y),pitch=Math.atan2(D.surfZ(id,site.u,site.v)+h-z-F.A.eyeLevel(p),r*K);
    const fp={p,q:{u:x,v:y,z,lv:1},yaw:Math.atan2(site.v-y,site.u-x),pitch,
      work:{site,id,k:'country',verb:action,origin:[x,y],pk:site.pk}};
    for(const u of dense?stride:[.339,.643]){
      raw.value=null;
      const a=make(fp,{kind:'use',action,el:u,dur:1,t:1.32+u},{id});
      paired('country/'+action,who,u,a,parts);
    }
  }
}

T.kit=assemble;

// 仅看腕部会漏掉指尖外翻。用送显前的实际指环检查长指和拇指是否从两侧合向真实木柄。
const wraps=[
  ['rod','rod',1,[0,0,0],Y,[-.75,0,.71],.099],
  ['rod','handle',0,[-.211,0,-.394],Z,[1,.31,0],.058],
  ['water','can',1,[0,0,0],Y,[-.795,0,.614],.102],
  ['fleece','fleece',1,[0,-.562,0],Y,[-.55,0,.84],.079],
  ['fleece','basket',0,trayEar.center,Y,[1,0,1.156],.059],
  ['milk','milk',0,jarEar.center,Y,[1,0,.733],.059],
  ['hive','hive',0,jarEar.center,Y,[1,0,.733],.059],
  ['worm','trowel',1,[0,0,0],Y,[-.83,0,.56],.115],
  ['milk','cup',1,[.574,0,0],Y,[-1,0,.811],.052],
  ['hive','dipper',1,[.365,0,0],[-1,0,0],[0,.44,1],.049],
  ['carry',null,1,latteSection.center,latteSection.axis,[-1,.16,.34],latteSection.radius]
];
function fingerTest(a,item,phase){
  const f=a.frame,[action,key,side,anchor,axis,normal,radius]=item;
  const label=[action,key,a.who,phase].join('/'),tag=side?'R':'L';
  const tool=key?a.objects.find(o=>o.key===key):a.objects[0];
  const turn=(o,v)=>{
    const p=T.pt({...o.transform,p:[0,0,0]},v);
    return mul([p[2],p[0],p[1]],o.scale);
  };
  const center=add(tool.at,turn(tool,anchor)),along=unit(turn(tool,axis)),r=radius*tool.scale*tool.transform.k;
  const inward=unit(turn(key==='handle'?a.objects[0]:tool,normal));
  near(center,f.fore[side],.00001,label+' 掌心不在器具轴线');
  F.draw(a,false,false);
  const {P:points,t}=f.mesh;
  // 六圈原骨架仍决定指根、指节和指尖。趾背圆角另有五圈插值面，
  // 用正式的 handEdges 校验每条边的端点，离柄和交面一并检查。
  const joints=t.handEdges;
  assert(joints?.length&&joints.length%4===0,label+' 缺少趾背接边');
  const roots=[],arc=[],tips=[];
  for(const part of ['finger'+tag+'0','finger'+tag+'1','finger'+tag+'2','thumb'+tag]){
    const j=t.slots.indexOf(part),start=t.muscle.indexOf(j);
    const n=part.startsWith('thumb')?12:10;
    const count=t.muscle.lastIndexOf(j)-start+1;
    assert(j>=0&&start>=0&&count===11*n,label+' '+part+' 指环排布 '+count);
    const mids=new Set();
    for(let a=0;a<joints.length;a+=4){
      const k=joints[a]/3-start;
      if(k<0||k>=count)continue;
      assert(Number.isInteger(k)&&k>=6*n&&!mids.has(k),label+' '+part+' 补环序号');
      assert(joints[a+1]===3*(start+k-6*n)&&joints[a+2]===3*(start+k-5*n),label+' '+part+' 接边错误');
      mids.add(k);
    }
    assert.equal(mids.size,5*n,label+' '+part+' 补环不全');
    tally.lastEdges=(tally.lastEdges||0)+mids.size;
    let root=[0,0,0],tip=[0,0,0],middle=[0,0,0],gap=Infinity;
    for(let k=0;k<count;k++){
      assert.equal(t.muscle[start+k],j,label+' '+part+' 掌指串位');
      const offset=3*(start+k);
      const v=sub([points[offset],points[offset+1],points[offset+2]],center);
      if(k<n)tip=add(tip,mul(v,1/n));
      if(k>=2*n&&k<3*n)middle=add(middle,mul(v,1/n));
      if(k>=5*n&&k<6*n)root=add(root,mul(v,1/n));
      gap=Math.min(gap,len(sub(v,mul(along,dot(v,along))))-r);
    }
    roots.push(root);
    const curl=dot(sub(tip,root),inward);
    const across=unit([along[1]*inward[2]-along[2]*inward[1],along[2]*inward[0]-along[0]*inward[2],along[0]*inward[1]-along[1]*inward[0]]);
    // 弯曲后的长指尖可自然越过中面，取中节来判从哪侧包握。
    arc.push(dot(middle,across));
    tips.push(tip);
    record.inwardMin=Math.min(curl,record.inwardMin??Infinity);
    high('digitVertex',Math.abs(gap));
    check(Math.abs(gap)<.012,'离柄或穿入',[label,part,gap]);
    check(curl>.061,'指尖反向',[label,part,curl]);
    tally.digits++;
  }
  // 食指到小指的根部近乎平行于器具轴线。腕向会随肘部距离改变，不能当作最终指排。
  const error=Math.acos(Math.min(1,Math.abs(dot(unit(sub(roots[0],roots[2])),along))))*180/Math.PI;
  high('digitAxisDegrees',error);
  check(error<2,'指排错轴',[label,error]);
  const gap=Math.min(...tips.slice(0,3).map(v=>len(sub(v,tips[3]))));
  record.thumbGap=Math.min(gap,record.thumbGap??Infinity);
  check(gap>.055,'掌指末环过近',[label,gap]);
  check(arc.slice(0,3).every(x=>x*arc[3]<0),'拇指没有与长指对合',[label,arc]);
}
state.id=null;tally.digits=0;
for(const species of Object.keys(P.SPECIES)){
  const p=pet(species);
  for(const row of wraps)for(const phase of dense?[.27,.51,.749]:[.51]){
    fingerTest(step(species,row[0],1,phase,{p}).a,row,phase);
  }
}

const summary={...tally,worlds:Object.keys(field.book).length,species:Object.keys(P.SPECIES).length,record,faults};
console.log(JSON.stringify(summary,(_,x)=>typeof x==='number'?round(x):x));
assert.deepEqual(faults,{},'工具握持有偏差');
