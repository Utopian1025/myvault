// node scripts/test-harbour-transfer.cjs [输出目录]
// 读取正式秤台和递货动画的世界网格。这是逐帧机械与手部目标检测，不代替角色蒙皮、真实按键和交易账簿验收。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
let clock=0,book=false,state;
const ctx=vm.createContext({window:{},console,performance:{now:()=>clock}});
const P=require('./load-landscapes.cjs')(ctx);
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/metro3d.js'),'utf8');
vm.runInContext(src.replace('  PP.METRO3D={','  PP.METRO3D={passOrder,'),ctx);
const U=P.METRO3D;
P.isle={dest:()=>'metro',fpState:()=>state};
P.hud={isOpen:()=>book};
P.METRO={staffed:()=>true};
const groups=[
  ['freshmilk','apple','pear','peach','carrot','henegg','potato','tomato','corn','berry','cabbage'],
  ['biscuit','d_milkbread','breadflour'],
  ['sunflower','rose','tulip','dryflower','lavender'],
  ['kit_oak','kit_glass','kit_clay'],['bait_lure']
];
const {max,min,abs,hypot}=Math,K=2.83/1.155;
const examples=[],counts={},rows=[];
let frames=0,grips=0,trials=0;
function check(q,reason,meta){
  if(q)return;
  counts[reason]=(counts[reason]||0)+1;
  if(examples.length<28)examples.push({reason,meta});
}
function points(data,s){
  const a=[];
  for(let i=0;i<data.length;i+=3)a.push([...s.local(data[i],data[i+1]),data[i+2]-s.z]);
  return a;
}
function box(items){
  const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
  for(const p of items)for(let i=0;i<3;i++){
    low[i]=min(low[i],p[i]);high[i]=max(high[i],p[i]);
  }
  return {low,high};
}
// 手掌常贴在盒面中间。以原本的三角片算最近点，不会把大平面中央当成空白。
function distanceToWrap(items,idx,x,y,h){
  const norm=(p)=>[p[0]-x,p[1]-y,(p[2]-h)/K];
  const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const point=(a,u,t)=>dot(a,a)+2*t*dot(a,u)+t*t*dot(u,u);
  const edge=(a,u)=>point(a,u,max(0,min(1,-dot(a,u)/max(1e-15,dot(u,u)))));
  const pts=items.map(norm);let d=Infinity;
  for(let i=0;i<idx.length;i+=3){
    const a=pts[idx[i]],b=pts[idx[i+1]],c=pts[idx[i+2]];
    const u=minus(b,a),v=minus(c,a);
    d=min(d,edge(a,u),edge(a,v),edge(c,minus(b,c)));
    const uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),D=uu*vv-uv*uv;
    if(D<1e-15)continue;
    const l=-dot(a,u),r=-dot(a,v),s=(l*vv-r*uv)/D,t=(r*uu-l*uv)/D;
    if(s>=0&&t>=0&&s+t<=1)d=min(d,dot(a,a)-s*l-t*r);
  }
  return Math.sqrt(max(0,d));
}
function run(s,id,kind,fps,n,step){
  const stateTag={id,shop:s.id,kind,fps,n,step};
  // 以小鸡、猫和北极熊三套不同的袖长与臂展覆盖木盘两端行程。另用正式全身测试验算全部 45 种。
  const [scale,sleeve]=kind==='chick'?[.837,.911]:kind==='polarbear'?[1.117,1.019]:[1,1];
  const style={scale,sleeve},reach=min(.811,.043+.704*scale*sleeve);
  const manned=kind!=='side';
  state={_hero:{humanoid:true,parcel:manned,frame:{rig:{style}}},yaw:s.yaw,p:{d:{species:manned?kind:'cat'}}};
  const [u,v]=manned?U.footPlace(s,state):s.uv(-.65,1.264);
  const q=state.q={u,v,z:s.z+step};
  const [x,y]=s.local(u,v);
  const start=clock+=3500;
  book=true;
  U.wrapOrder(s.pk,id,n);
  const packet=state.metroParcel;
  const m=new P.g3.Mesh();
  m.capturePet=()=>true;
  U.passOrder(m);
  assert.equal(packet.started,null);
  assert(!U.parcelGrip(state,clock*.001));
  book=false;
  const row={...stateTag,maxLift:0,maxGap:0,minGap:1,maxSlide:0,pick:0,maxPalmSurface:0,contacts:0};
  const ticks=[...new Set([0,121,212,394,511,672,938,947,962,1039,1192,1298,1489,1573,1713,1725,1726,1960,2211,2241,2400,
    ...Array.from({length:Math.ceil(2.4*fps)},(_,i)=>i*1000/fps)])].sort((a,b)=>a-b);
  for(const dt of ticks){
    frames++;
    const info={...stateTag,dt};
    clock=start+dt;
    for(const key of ['p','c','n','m','w'])m[key].length=0;
    const order=U.passOrder(m),grip=U.parcelGrip(state,clock*.001);
    if(dt>=1726){
      check(!state.metroParcel&&(!order||order.returning),'货包重复或退回时再交货',info);
      if(dt>=2241)check(!grip&&!m.p.length,'收回结束仍有浮件',info);
      continue;
    }
    check(!!order&&!order.returning&&packet.mesh&&state.metroParcel===packet,'动画在收货以前中止',info);
    const tray=points(m.p,s),items=points(packet.mesh.P,s),parcel=box(items);
    const top=box(tray).high[2],lip=box(tray.filter(p=>p[2]>top-.00005));
    const z=parcel.low[2];
    // 用这件货在秤盘上停稳时的实际底面作零点。纸包绳结比木托盘低约 0.0012。
    if(dt>=1298&&dt<=1419)row.clearance=z-top;
    const lift=grip&&dt>1419?max(0,z-top-row.clearance):0;
    const left=lip.low[0],right=lip.high[0],back=lip.low[1],front=lip.high[1];
    row.maxSlide=max(row.maxSlide,front+.046);
    check(top<=4.3001&&left>-.524&&right<.156&&back>-.846&&front<y-.269,'秤盘撞击柜体或顾客',{...info,lip,x,y});
    check(parcel.low[0]>-.524&&parcel.high[0]<.156,'货物碰到两翼',{...info,parcel});
    const base=box(items.filter(p=>p[2]<z+.045));
    const a=base.low[1],b=base.high[1];
    const backOverlap=max(0,min(-.846,b)-max(-1.269,a));
    const onDesk=backOverlap>.0001&&abs(z-4.3)<.014;
    const trayOverlap=max(0,min(front,b)-max(back,a));
    const onTray=trayOverlap>.0001&&abs(z-top)<.014;
    const area=((onDesk?backOverlap:0)+(onTray?trayOverlap:0))/(b-a);
    const gap=z-(onDesk?4.3:top);
    row.maxLift=max(row.maxLift,lift);
    if(lift>.0001){
      check(manned&&grip.l>.999&&grip.r>.999&&lift<.188&&dt>=1419,'没有双手承托就抬起',{...info,lift});
    }else{
      row.minGap=min(row.minGap,gap);row.maxGap=max(row.maxGap,gap);
      check(area>.816&&gap>=-.0002&&gap<.014,'货包底部支撑不足或陷板',{...info,base,lip,z,area,gap});
    }
    if(dt<=947)check(z>=4.299&&z<=4.31,'掌柜推货时提早下降',{...info,z});
    if(!manned)check(!grip,'侧面顾客被隔空拉向秤盘',info);
    if(manned&&dt>=1299){
      check(grip&&grip.l>.999&&grip.r>.999,'未到双手交接时间或未伸手',info);
      if(!grip)continue;
      for(const [key,sign] of [['left',-1],['right',1]]){
        const hand=grip[key],[px,py]=s.local(...hand),height=hand[2]-q.z;
        const valid=(px-x)*sign>.16&&(px-x)*sign<.2511&&abs(y-py-reach+lift*.012/.187)<.00001&&
          height-lift>=3.67&&height-lift<4.331&&abs(hand[2]-s.z-z+row.clearance-.376)<.00001;
        check(valid,'左右手位置与站位关系不符',{...info,key,px,py,height,x,y});
        const distance=distanceToWrap(items,packet.mesh.template.I,px,py,hand[2]-s.z);
        row.maxPalmSurface=max(row.maxPalmSurface,distance);
        check(distance<.059,'手掌目标离包装物过远',{...info,key,distance});
        row.contacts++;grips++;
      }
      const old=state.yaw;
      state.yaw+=Math.PI/2;
      check(!U.parcelGrip(state,clock*.001),'转身时被秤盘拉回',info);
      state.yaw=old;
      const oldU=q.u,oldV=q.v;
      [q.u,q.v]=s.uv(.964,y);
      check(!U.parcelGrip(state,clock*.001),'离开柜台仍能隔空接货',info);
      q.u=oldU;q.v=oldV;
      row.pick++;
    }
  }
  if(manned)check(row.pick>9&&row.maxLift>.186,'未覆盖缩手前的提货',row);
  U.wrapOrder(s.pk,id,1);U.wrapOrder(s.pk,id,-1);
  check(!state.metroParcel,'已经使用的商品再次递出',stateTag);
  rows.push(row);trials++;
}
for(const [i,items] of groups.entries())for(const id of items)for(const fps of [30,60])for(const kind of ['cat','chick','polarbear','side']){
  run(U.sites[i],id,kind,fps,fps===30?1:3,fps===30?0:.25);
}
const report={trials,frames,grips,counts,examples,rows};
if(process.argv[2]){const d=path.resolve(process.argv[2]);fs.mkdirSync(d,{recursive:true});fs.writeFileSync(path.join(d,'transfer.json'),JSON.stringify(report,null,2));}
console.log(JSON.stringify({trials,frames,grips,counts,examples:examples.slice(0,2)}));
assert(!examples.length,'山港秤台递接测试未通过');
