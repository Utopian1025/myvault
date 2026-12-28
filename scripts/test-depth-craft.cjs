// node scripts/test-depth-craft.cjs
// 用正式地形、网格和账本重放三处原野手艺；不创建与原外景同名的假地图。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
if(require.main===module)require('node:os').setPriority(16);
const keys=['meadow','undergrove','cave'];
const lanes=['scent','spawnCap','strike'];
const norm=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v);
function fixture(F,Clock=Date,scene=false){
  const R=require('./inspect-traveler.cjs')(),{P,ctx,load}=R;
  ctx.Date=Clock;
  if(F)P.FIELDWORK=F;
  else{load('fieldwork');F=P.FIELDWORK;}
  load('depthLand');load('depthCraft');
  const D=P.DEPTH_CRAFT,worker={g3:P.g3};
  // 离线构建只有几何模块，绝不能依赖主线程账本。
  vm.runInNewContext('('+P.geometryModules.depthCraft.toString()+')()',{window:{PP:worker}});
  if(scene)for(const key of ['fort_city','botany','depthRelief','depthLinks','depthAir','depthUpland','depthBoughs','depthMeadow','depthCanopy','depthGrotto']){
    if(require('node:fs').existsSync(require('node:path').join(__dirname,'../renderer/js/'+key+'.js')))load(key);
  }
  const rooms={},shape=()=>new P.g3.Mesh();
  for(const id of keys){
    const room=F.chambers[id],L=P.DEPTH_LAND.level(room.id),pin=L.pins[room.i];
    if(scene){
      const map=shape();P.DEPTH_ART?.build(map,L);P['DEPTH_'+room.id.toUpperCase()]?.build(map,L);
    }
    const m=shape(),old=L.solids.slice();
    worker.DEPTH_CRAFT.build(m,L);
    const c=structuredClone(L.craftData);L.craftData=c;
    assert.equal(c.id,id);assert.equal(c.pin,pin.i);assert.equal(c.sites.length,3);
    assert.equal(L.solids.length,old.length+3);
    rooms[id]={L,pin,old,base:m,sites:c.sites};
  }
  const point=(id,i)=>{
    const {L,pin,sites}=rooms[id],e=sites[i],q={u:e.x,v:e.y,z:L.ground(e.x,e.y)};
    const choice=D.get(L,pin,q,e.yaw);
    assert.equal(choice.site,e,id+' 目标身份变化');assert.equal(choice.i,i);
    return {L,pin,q,yaw:e.yaw,choice};
  };
  const operation=(id,i,s)=>{
    if(!rooms[id])return ()=>F.use(F.sites(id)[i],s.rev);
    const {L,pin,q,yaw,choice}=point(id,i);
    assert.equal(choice.revision,s.rev);assert.equal(choice.code,s.code);
    return ()=>D.use(L,pin,null,q,yaw,choice);
  };
  const draw=(id,i,t=3.714,clock)=>{
    const {L,pin,q,yaw,choice}=point(id,i),m=shape();
    D.dyn(m,L,{eye:[q.u,q.v,q.z+4.2],t,player:q,work:clock==null?null:{choice,t:clock}});
    return m;
  };
  const mesh=(m,i)=>{
    const points=[];
    for(let k=0;k<m.m.length;k++)if(Math.floor(m.m[k]/32)===7920+i)points.push(...m.p.slice(3*k,3*k+3));
    return points;
  };
  return {R,P,F,D,rooms,point,operation,draw,mesh};
}
module.exports=fixture;

if(require.main===module){
  let now=+new Date(2026,11,27,11,17),save={},active=null,full=false;
  class Clock extends Date{static now(){return now;}}
  const {R,P,F,D,rooms,point,operation,draw,mesh}=fixture(null,Clock,true);
  const items={},history=[],texts=[];
  P.LIFE=undefined;P.CIV=undefined;
  P.econ={ITEMS:{},E:()=>save,give:key=>{
    if(full)return false;items[key]=(items[key]||0)+1;P.econ.ITEMS[key]={name:key};return true;
  }};
  P.isle={dest:()=>active};P.journal={note:(k,x)=>history.push({k,...x})};
  P.season=()=>'summer';P.env={get:()=>({fx:{wind:.22,rain:.12}})};
  const report={stations:[],walk:0,contacts:0,steps:0,saves:0,art:{},messages:0};
  const note=(s)=>{texts.push(s);assert(s&&!/undefined|null/.test(s),s);};
  const finite=m=>{
    for(const k of ['p','c','m','w','n'])assert(m[k].every(Number.isFinite),k+' 非有限值');
    for(let j=0;j<m.n.length;j+=3)assert(Math.hypot(m.n[j],m.n[j+1],m.n[j+2])>.99,'退化三角形 '+j);
    assert.equal(m.pick,0);assert.equal(m.p.length%9,0);
    return m.p.length/9;
  };
  assert.equal(Object.keys(F.cards).length,14);assert.equal(Object.keys(F.book).length,11);
  for(const id of keys){
    const {L,pin,base,sites}=rooms[id];
    const st=finite(base);assert(st<=8000&&st>930,'谷内旧手艺超过分配的静态面数 '+id+' '+st);
    assert.equal(F.sites(id).length,0);assert.equal(F.list(id).length,0);assert.equal(F.book[id],undefined);
    assert(F.chambers[id].label.includes(pin.name));assert.equal(F.pieces(id).length,3);
    assert.equal(F.exchange(id).to,['snow','forest','academy'][keys.indexOf(id)]);
    const pair=F.exchange(F.exchange(id).to);
    assert.equal(pair.craft,id);assert.equal(pair.to,'home');assert.equal(pair.toLabel,F.chambers[id].label);
    assert(!D.get(L,L.pins.find(x=>x!==pin)));assert(D.map(L,pin));
    assert(L.pins.some(p=>D.harvest(L,p)),id+' 缺生态操作相邻提示');
    const occupied=L.solids.slice(-sites.length);
    let radius=0,foot=0,high=0;
    for(let k=0;k<base.p.length;k+=3){
      const [u,v,z]=base.p.slice(k,k+3),h=z-L.ground(u,v),r=Math.hypot(u-pin.u,v-pin.v);
      radius=Math.max(radius,r);
      if(sites.some(s=>Math.hypot(u-s.x,v-s.y)<.804))foot=Math.max(foot,h);
      const pick=Math.floor(base.m[k/3]/32)-7920;
      const solid=occupied[pick],rock=base.m[k/3]%32===P.g3.MAT.rock;
      if(h>.334&&(solid||rock)){
        const q=solid||occupied.reduce((a,b)=>norm({u,v},a)<norm({u,v},b)?a:b);
        const diff=norm({u,v},q)-q.r;
        high=Math.max(high,diff);
        assert(diff<.0001&&z<q.z+q.h,id+' 硬件越出碰撞体 '+[u,v,z,h,pick,diff,q.z+q.h-z]);
      }
    }
    assert(radius<=4.3&&foot<.161,id+' 配景侵占落脚位置或外缘 '+[radius,foot]);
    (report.borders||={})[id]={radius,foot,high};
    for(const site of sites){
      const i=site.i,{q,yaw,choice}=point(id,i),e=site;
      assert.equal(choice.verb,lanes[keys.indexOf(id)]);assert(choice.label);
      assert.equal(D.get(L,pin,pin,Math.atan2(e.v-pin.v,e.u-pin.u)).i,i);
      for(let j=0;j<=40;j++){
        const u=pin.u+(q.u-pin.u)*j/40,v=pin.v+(q.v-pin.v)*j/40,z=L.ground(u,v);
        assert(Number.isFinite(z)&&L.edge(u,v)>.54&&L.roof(u,v)-z>4.5,'通路不足 '+id+i);
        for(const t of L.solids)if(t.z<z+5.37&&t.z+t.h>z+.071)
          assert(norm({u,v},t)>t.r+.54,'已有障碍堵住落脚处 '+id+i);
        report.walk++;
      }
      assert(L.clear(site.u,site.v)-site.r>1.75,'侵占主路');
      for(const start of sites)for(let t=0;t<=20;t++){
        const u=start.x+(q.u-start.x)*t/20,v=start.y+(q.v-start.y)*t/20;
        for(const x of L.solids)if(x.z<L.ground(u,v)+5.37&&x.z+x.h>L.ground(u,v)+.071)
          assert(norm({u,v},x)>x.r+.54,'工作点之间不能通行 '+id+' '+start.i+'→'+i);
      }
      const pts=mesh(base,i);assert(pts.length>0);
      let first;
      for(let j=0;j<=96;j++){
        const target=D.aim(L,pin,j/96,choice);
        const dx=target[0]-q.u,dy=target[1]-q.v,up=target[2]-q.z;
        const ahead=dx*Math.cos(yaw)+dy*Math.sin(yaw),side=dx*Math.sin(yaw)-dy*Math.cos(yaw);
        assert(ahead>1.58&&ahead<1.82&&Math.abs(side)<.001&&up>2.1&&up<2.68);
        if(first)assert.deepEqual(target,first);
        else{
          let gap=Infinity;
          for(let k=0;k<pts.length;k+=3)gap=Math.min(gap,Math.hypot(...target.map((x,n)=>x-pts[k+n])));
          assert(gap<.00001,'工作面没有接上实物 '+id+i+' '+gap);
          first=target;report.stations.push({id,i,ahead,side,up,gap});
        }
        report.contacts++;
      }
      const before=JSON.stringify(save);
      assert.equal(F.use(F.pieces(id)[i],choice.revision),null);
      for(const [p,a,c] of [[q,yaw+Math.PI,choice],[{...q,z:q.z+8},yaw,choice],[{...q,v:q.v+4},yaw,choice],
        [q,yaw,{...choice,site:{...site}}],[q,yaw,{...choice,revision:1}],[q,yaw,{...choice,code:choice.code+1}]]){
        assert.equal(D.use(L,pin,null,p,a,c),null,id+' 越界或选择过期仍扣物');
      }
      active='forest';assert.equal(D.use(L,pin,null,q,yaw,choice),null);active=null;
      assert.equal(JSON.stringify(save),before,id+' 查询、绘制或取消改坏账本');
    }
    const m=draw(id,1),idle=finite(m);
    assert(idle>0);report.art[id]={static:st,idle};
    const old=F.exchange(id).to;
    const finish=(key,start)=>{
      let k=0;
      do{
        const s=F.state(key),i=k===0&&start!=null?start:F.guide(key,s);
        assert(k<24&&i>=0,key+' 死路');
        const a=F.pieces(key)[i],expected=F.resolve(a,s,now);
        if(rooms[key]){
          const {q,yaw,choice}=point(key,i),view=D.get(L,pin);
          if(start==null||k)assert.equal(view.i,i);
          const at=key==='meadow'?.47:key==='cave'?.477:.45,before=draw(key,i);
          const pulse=clock=>mesh(draw(key,i,3.714,clock),i);
          const p0=mesh(before,i),p1=pulse(46/96),edge=choice.site.hit;
          assert.deepEqual(pulse(at-.0001),p0,'工具还没到就有粉或音纹');
          assert(p1.length>p0.length,key+' 接触瞬间没有响应');
          assert.deepEqual(pulse(.988),p0,'收起以后重放了效果');
          let nearest=Infinity;
          for(let j=p0.length;j<p1.length;j+=3)
            nearest=Math.min(nearest,Math.hypot(...edge.map((x,n)=>p1[j+n]-x)));
          assert(nearest<.101,key+' 响应离开了实际接触点 '+nearest);
          let peak=0;
          for(let t=0;t<=96;t+=4)peak=Math.max(peak,finite(draw(key,i,3.714,t/96)));
          assert(peak<1610,'挥动时面数超出预算');
          report.feedback||={};report.feedback[key]={samples:1+(report.feedback[key]?.samples||0),
            peak:Math.max(peak,report.feedback[key]?.peak||0),distance:Math.max(nearest,report.feedback[key]?.distance||0)};

          assert(D.map(L,pin));
          if(expected.first){
            full=true;const before=JSON.stringify(save);
            assert.equal(D.use(L,pin,null,q,yaw,choice).ok,false);
            assert.equal(JSON.stringify(save),before);full=false;
          }
          const x=D.use(L,pin,note,q,yaw,choice);
          assert(x?.changed&&x.s.rev===s.rev+1);
          assert.equal(D.use(L,pin,null,q,yaw,choice),null,'重复结算');
          assert.deepEqual(x.s.a,expected.s.a);
        }else{
          active=key;assert(operation(key,i,s)().changed);active=null;
        }
        save=JSON.parse(JSON.stringify(save));now+=1350;report.steps++;report.saves++;k++;
      }while(!F.state(key).done);
    };
    finish(id);assert(F.exchange(id).ready);
    finish(old);assert(F.exchange(old).ready);
    assert(F.revisit(old).to==='home'&&F.revisit(old).craft===id);
    const firstOffer=F.state(id).offer;assert.equal(firstOffer,1);
    finish(id,F.revisit(id).i);
    assert(!F.exchange(old).ready);assert(F.ecology(id).imported);
    finish(old,F.revisit(old).i);
    assert(F.ecology(old).imported&&!F.exchange(id).ready);
    assert(F.exchange(old).ready&&F.state(id).offer===2);
    const early=draw(id,1);
    now+=3600000;
    const late=draw(id,1);
    report.art[id].young=finite(early);report.art[id].mature=finite(late);
    assert(report.art[id].mature<=1610&&late.p.length>early.p.length,id+' 休眠期后无生长');
    assert.equal(F.state(id).round,2);assert(F.state(id).habitat.imported);
  }
  assert.equal(history.length,6);
  assert.equal(history.filter(h=>keys.includes(h.place)).length,3);
  for(const id of keys)assert.equal(items[F.cards[id].gift],1);
  const before=JSON.stringify(save);
  now+=86400000;
  for(const id of keys){
    assert(F.state(id).wake&&F.state(id).offer);assert(D.map(rooms[id].L,rooms[id].pin));
    assert(!D.get(rooms[id].L,{...rooms[id].pin}));
  }
  assert.equal(JSON.stringify(save),before,'跨日查看误扣存量');
  report.messages=texts.length;report.journal=history.length;report.items=items;
  console.log(JSON.stringify(report,(_,x)=>typeof x==='number'?+x.toFixed(6):x));
}
