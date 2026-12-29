// node scripts/test-port-life112.cjs [目录]
// 从正式装配函数取局部网格。常驻屋面、按距离提交的物件和人物的手均独立复核。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(12);
const ctx=vm.createContext({window:{},console,performance,Date});
const P=require('./load-landscapes.cjs')(ctx),G=P.g3,M=G.MAT;
const read=name=>fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+name+'.js'),'utf8');
vm.runInContext(read('metro3d').replace('  PP.METRO3D={',
  '  PP.art112={bakeVault,weavingLoft,frontage,fishHall,treePlan,crown,beacon,market,harbourPalm,harbourFlag,pilotBay,wharfBox,staff:counterObjects,stocked,displayStock,grove,ladenArm,winterSpray,counterDetails,wharfFittings,rackY};PP.METRO3D={'),ctx);
vm.runInContext(read('coveHouses').replace('  PP.QUARTER={','  PP.pilot112={loft,pilotPorch,pilotLoft,innerTimber,frame,hearth};PP.QUARTER={'),ctx);
vm.runInContext(read('tideGardens').replace('  P.SEAWALL={','  P.cabin112=cabin;P.seaTree112=cypress;P.SEAWALL={'),ctx);
const A=P.art112,H=P.pilot112,{abs,min,max,hypot}=Math;
const pier=P.METRO3D.sites.find(s=>s.id==='pier'),market=P.METRO3D.sites.find(s=>s.id==='market');
const home=P.QUARTER.find('quay'),out=process.argv[2],issues=[];
const report={roofs:[],near:[],houses:[],hands:[],milk:{},desk:[],skirt:[],flags:[],hood:[],issues};
const verify=(ok,why,data)=>{if(!ok)issues.push({why,data});};
const round=n=>+n.toFixed(6);
function model(make){
  const m=new G.Mesh();
  make(m);
  assert(m.p.length>0&&m.p.length%9===0);
  for(const v of [m.p,m.m,m.c,m.n,m.w])assert(v.every(Number.isFinite));
  return m;
}
function faces(m,s){
  const rows=[];
  for(let j=0;j<m.p.length;j+=9){
    const p=[0,3,6].map(k=>[...s.local(m.p[j+k],m.p[j+k+1]),m.p[j+k+2]-s.z]);
    rows.push({p,mat:m.m[j/3]&31,pk:m.m[j/3]>>5});
  }
  return rows;
}
function scan(rows,x,y,k=2){
  const l=k===0?1:0,h=k===2?1:2,out=[];
  for(const face of rows){
    const [a,b,c]=face.p,X=x-a[l],Y=y-a[h],u=b[l]-a[l],v=b[h]-a[h],r=c[l]-a[l],s=c[h]-a[h];
    const det=u*s-v*r;
    if(abs(det)<1e-10)continue;
    const m=(X*s-Y*r)/det,n=(u*Y-v*X)/det;
    if(m<-.0000001||n<-.0000001||m+n>1.0000001)continue;
    out.push({value:a[k]+m*(b[k]-a[k])+n*(c[k]-a[k]),mat:face.mat});
  }
  return out.sort((a,b)=>a.value-b.value);
}
// 无论是否预热近景都有完整屋顶。逐行发射雨线，并取实际最低上盖。
for(const snow of [false,true]){
  const season=snow?'winter':'summer',o={season,snow};
  for(const s of [market,pier,home]){
    const {id,w,d}=s;
    const fixed=faces(model(m=>{
      if(s===home)H.loft(m,s,s.top-.467);
      else (s===pier?A.beacon:A.market)(m,s,o);
    }),s);
    const cover=fixed.filter(({p})=>p.some(a=>a[2]>=10.48));
    const rec={id,season,checks:0,holes:0,lowest:Infinity,highest:-Infinity,entry:0,window:0,open:0,misses:[]};
    for(let i=0;i<47;i++)for(let j=0;j<39;j++){
      const x=w*(2*(i+.452)/47-1),y=d*(2*(j+.615)/39-1);
      const hits=scan(cover,x,y).filter(t=>t.value>10.481);rec.checks++;
      if(!hits.length){
        if(rec.holes++<3)rec.misses.push([x,y].map(round));
      }else{
        rec.lowest=min(rec.lowest,hits[0].value);rec.highest=max(rec.highest,hits[0].value);
      }
    }
    rec.lowest=round(rec.lowest);rec.highest=round(rec.highest);
    verify(!rec.holes&&rec.highest-rec.lowest>1.763,'屋顶未闭合或中央拱顶消失',rec);
    if(s!==home){
      for(let i=-7;i<=7;i++)for(let j=0;j<14;j++){
        const x=.108*i,y=d+.083*(j-2),hits=scan(fixed,x,y).filter(t=>t.value>.235&&t.value<8.333);
        if(hits.length<1)rec.entry++;
      }
      verify(rec.entry===210,'进门净高不够',rec);
    }
    if(s===pier){
      // 玻璃后面不能再有同位置的遮光板，风口不能漏成一条直通的空缝。
      for(let i=-8;i<=8;i++){
        const rear=scan(fixed,-.973+i*.05,7.712,1).filter(t=>abs(t.value+d)<.4);
        if(rear.length&&rear.every(t=>t.mat===M.glass))rec.window++;
        const starboard=scan(fixed,d/2+i*.105,6.732,0).filter(t=>abs(t.value-w)<.19);
        if(starboard.length&&starboard.every(t=>t.mat===M.glass))rec.open++;
      }
      verify(rec.open>=14&&rec.window>=14,'海侧舷窗或塔后小窗没有真实通光',rec);
      for(let i=-14;i<=14;i++){
        const line=scan(fixed,.214*i+.031,11.117,1);
        verify(line.some(t=>abs(t.value+d)<.3&&t.mat===M.plank),'百叶从后墙脱开',i);
      }
    }
    report.roofs.push(rec);
  }
  for(const sign of [-1,1]){
    // 只剖雨棚与旗布本体，旗杆和挂钩可相接。
    const shade=faces(model(m=>A.pilotBay(m,pier,sign,snow)),pier);
    const flag=faces(model(m=>A.harbourFlag(m,pier,sign)),pier);
    const y=flag.flatMap(f=>f.p.map(q=>q[1]));
    const lip=shade.filter(t=>t.p.some(p=>p[2]>=9.08)&&t.p.every(p=>p[2]<11.96));
    const gap=round(min(...y)-max(...lip.flatMap(t=>t.p.map(p=>p[1]))));
    report.flags.push({sign,season,gap});
    verify(gap>.086,'公建渡旗穿过雨棚',report.flags.at(-1));
  }
  const cabin=faces(model(m=>P.cabin112(m,home,snow)),home),hood=faces(model(m=>H.pilotPorch(m,home,snow)),home);
  let n=0,margin=Infinity;
  for(let j=0;j<36;j++){
    const y=home.d+.153+.027*j;
    for(let i=0;i<27;i++){
      const z=9.746+i*.055;
      const cabinLeft=scan(cabin,y,z,0).filter(t=>t.mat!==M.metal);
      const hoodRight=scan(hood,y,z,0).filter(t=>t.value<0);
      if(cabinLeft.length&&hoodRight.length){n++;margin=min(margin,cabinLeft[0].value-hoodRight.at(-1).value);}
    }
  }
  report.hood.push({season,sections:n,margin:round(margin)});
  verify(n>20&&margin>.026,'舱底和左边屋檐相交',report.hood.at(-1));
  for(const s of P.QUARTER.homes){
    const shell=faces(model(m=>{for(let i=0;i<4;i++)H.frame(m,s,i);H.hearth(m,s);}),s);
    const panes=[];
    for(const side of [-1,1]){
      const x=side*(s.w+1.181)*.505;
      const h=3.845-s.frontCap;
      for(const [z,bar] of [[4.59,false],[3.945+h*.864,false],[3.945+h*.69+.079,true]]){
        const line=scan(shell,x+.174,z,1).filter(t=>abs(t.value-s.d)<.23);
        const seen=line.some(t=>t.mat===M.glass)&&line.some(t=>t.mat===M.plank)===bar;
        verify(seen&&line.every(t=>t.mat===M.glass||bar&&t.mat===M.plank),'前窗透射或横档缺失',{id:s.id,x,z,bar,line});
        panes.push(line.length);
      }
    }
    const detail=model(m=>{H.innerTimber(m,s);if(s===home)H.pilotLoft(m,s,s.top-.467,null);});
    const near=Float32Array.from(detail.p),series=[];
    for(const [u,v] of [[s.cx+21.02,s.cy],s.outside,s.stand,s.uv(0,-s.d-.67),s.outside]){
      const m=new G.Mesh(),before=G.detail;let delivered=false;
      G.detail=(mesh,key,...args)=>{
        if(key!=='sward-'+s.id+'-'+season)return;
        return before(mesh,key,...args);
      };
      m.capturePet=(tpl,p,n,pk)=>{
        assert.equal(pk,0,'檐下细件不抢拾取号');
        // 门槛在梁前。以受检房间本身的实物定位，检查整段梁是否进入实际提交数组。
        const i=p.findIndex((q,i)=>!(i%3)&&q===near[0]&&p[i+1]===near[1]&&p[i+2]===near[2]);
        delivered=i>=0&&near.every((q,j)=>p[i+j]===q);
        return true;
      };
      try{P.QUARTER.verge(m,{player:{u,v,z:s.z},...o},[]);}
      finally{G.detail=before;}
      series.push(delivered);
    }
    verify(series.join()==='false,true,true,true,true','门口、房内、后窗与折返未交付同一组梁',{id:s.id,season,series});
    report.houses.push({id:s.id,season,series,panes});
  }
  // 进店距离以外仍保留辊磨承重梁和织房坡顶；进店后提交纹样与梁件。
  for(const s of P.METRO3D.sites.filter(s=>s.id==='bakery'||s.id==='works')){
    const cover=faces(model(m=>(s.id==='bakery'?A.bakeVault:A.weavingLoft)(m,s,false)),s);
    const rec={id:s.id,season,checks:0,holes:0,lowest:Infinity,highest:-Infinity};
    for(let i=0;i<41;i++)for(let j=0;j<33;j++){
      const x=s.w*(2*(i+.638)/41-1),y=s.d*(2*(j+.324)/33-1);
      const hits=scan(cover,x,y).filter(v=>v.value>10.34);
      rec.checks++;
      if(!hits.length)rec.holes++;
      else{rec.lowest=min(rec.lowest,hits[0].value);rec.highest=max(rec.highest,hits[0].value);}
    }
    rec.lowest=round(rec.lowest);rec.highest=round(rec.highest);
    verify(!rec.holes&&rec.highest>13.67&&rec.lowest>10.37,'磨坊或织房顶缘缺失',rec);
    report.roofs.push(rec);
  }
  {
    const all=faces(model(m=>A.market(m,market,o)),market);
    const cloth=faces(model(m=>A.fishHall(m,market,snow)),market)
      .filter(q=>q.mat===(snow?M.snow:M.cloth)&&q.p.every(t=>t[2]<14.997));
    let tested=0,clearance=1e4;
    for(const t of all)if(t.mat!==M.cloth&&t.mat!==M.leaf&&t.mat!==M.snow)for(const [x,y,h]of t.p){
      if(abs(x)<A.frontage[0]+.218||h<12.1||h>13.6)continue;
      const top=scan(cloth,x,y).at(-1)?.value;
      if(top){clearance=min(clearance,top-h);tested++;}
    }
    const stat={season,tested,clearance:round(clearance)};
    report.skirt.push(stat);
    verify(tested>0&&clearance>=.012,'鱼市侧柱或柜梁穿出红布',stat);
  }
  for(const s of P.METRO3D.sites){
    const expectedGroups=['civic','garden'].includes(s.id)?1:2;
    // 捕获绘制队列实际交出的分组。仅留在 counterHits 中的碰撞副本无法通过。
    const before=G.detail,rounds=[];
    const hit=(pos,label)=>{
      let active;
      const m=new G.Mesh(),captures=[];
      G.detail=(mesh,key,...args)=>{active=key;return before(mesh,key,...args);};
      m.capturePet=(tpl,p,n,pk)=>{
        if(active.startsWith('wharf-lining-'+s.id)||active==='metro-counter-'+s.pk){
          const expected=new G.Mesh(),lining=active.startsWith('wharf-');
          if(lining)A.wharfFittings(expected,s,snow);else A.counterDetails(expected,s);
          assert.deepEqual(Array.from(p),Array.from(new Float32Array(expected.p)),active+' 近景几何未传入');
          assert.equal(pk,lining?0:s.pk*32,active+' 拾取号');
          captures.push([active,p.length/9]);
        }
        return true;
      };
      try{A.staff(m,{player:{u:pos[0],v:pos[1],z:s.z},...o});}
      finally{G.detail=before;}
      verify(captures.length===(label==='远处'?0:expectedGroups),'柜面和近景显隐异常',{id:s.id,label,captures});
      rounds.push({label,captures});
    };
    hit([s.cx+20.02,s.cy],'远处');hit(s.outside,'店外');hit(s.stand,'柜前');hit(s.door,'出店');hit(s.stand,'折返');
    report.near.push({id:s.id,season,rounds});
  }
}
// 两排奶瓶各自量底面与冰槽的接缝。禁止单独摆一个装饰瓶骗过存量。
{
  const slot=A.stocked.find(q=>q.id==='freshmilk'),tub=faces(model(m=>A.counterDetails(m,market)),market);
  const gaps=[];
  for(let j=0;j<slot.cap;j++){
    const mesh=model(m=>slot.put(m,market,j)),bottle=faces(mesh,market);
    const bottom=min(...bottle.flatMap(t=>t.p.map(q=>q[2])));
    const x=-market.w+.706+(j<6?-.195:.194),y=A.rackY(market,5-j%6,6,.247);
    const support=scan(tub,x,y).filter(q=>q.value<=bottom+.04).at(-1);
    gaps.push(round(bottom-(support?.value??-999)));
  }
  const stock=Object.fromEntries(A.stocked.map(q=>[q.id,0])),series=[],old=P.G;
  // 沙盒只有这份内存对象。只放奶瓶，比较真正在售的索引三角面，防止空摊仍留一套假货。
  try{
    P.G={save:{econ:{metro:{stock}}}};
    for(const n of [0,1,6,7,slot.cap,3,0]){
      stock[slot.id]=n;
      const m=new G.Mesh(),expected=new G.Mesh();
      for(let j=0;j<n;j++)slot.put(expected,market,j);
      const [u,v]=market.stand;
      A.displayStock(m,{player:{u,v,z:market.z}});
      const submitted=m.m.filter(v=>(v>>5)===market.pk).length/3;
      verify(submitted===expected.p.length/9,'库存与实物不符',{n,submitted});
      series.push([n,submitted]);
    }
  }finally{P.G=old;}
  report.milk={n:slot.cap,gaps,series};
  verify(gaps.every(v=>abs(v)<.00001),'冰槽与在售奶瓶底部错位',gaps);
}
// 拆开模型检查连续边界。四个指腹与手掌相连，仅允许袖口里的一圈开边。
for(const near of [true,false])for(const sign of [-1,1]){
  const hand=model(m=>A.harbourPalm(m,sign,near,'#d5a68b','#aa846c','#ecb091'));
  const edges=new Map();
  const point=j=>hand.p.slice(j,j+3).map(q=>Math.round(q*1e6)).join(',');
  let bad=0;
  for(let i=0;i<hand.p.length;i+=9){
    for(let j=0;j<3;j++){
      const a=point(i+j*3),b=point(i+((j+1)%3)*3);
      const key=[a,b].sort().join('|');
      if(a===b)bad++;
      edges.set(key,(edges.get(key)||0)+1);
    }
  }
  let border=0;
  for(const [key,n] of edges){
    if(n===1&&key.split('|').every(p=>+p.split(',')[2]<-180000)){border++;continue;}
    if(n!==2)bad++;
  }
  report.hands.push({sign,near,faces:hand.p.length/9,border,bad});
  verify(!bad&&border>0,'掌丘与指蹼断开',report.hands.at(-1));
}
// 从正式的当班人员和手掌网格量柜台货样之间的保守下界。仅核站班/招呼姿态，包裹另有交接测试。
{
  const {PP:T,draw}=require('./test-vellora-portrait-detail.cjs').load();
  const o={season:'summer',snow:false,t:.33,player:{u:24,v:24,z:0}};
  T.METRO3D.dyn(new T.g3.Mesh(),o);
  const onDuty=T.METRO3D.traffic();
  const bounds=points=>[0,1,2].map(k=>{
    let lo=1e4,hi=-1e4;
    for(const q of points){lo=min(lo,q[k]);hi=max(hi,q[k]);}
    return [lo,hi];
  });
  const gap=(a,b)=>max(...a.map(([u,v],k)=>max(u-b[k][1],b[k][0]-v)/(k===2?2.83/1.155:1)));
  for(const [index,s]of P.METRO3D.sites.entries()){
    const actor=onDuty.find(v=>v.id===s.id);
    assert(actor,'没有当班人员 '+s.id);
    const items=faces(model(m=>A.counterDetails(m,s)),s).map(t=>bounds(t.p));
    const player={u:s.stand[0],v:s.stand[1],z:s.z},minima=[1e4,1e4];
    for(let i=0;i<96;i++){
      const {rig}=draw(index,i*.125,actor,{player,remote:false});
      for(let k=0;k<2;k++){
        const {from,to}=rig.ranges['hand'+k],sample=[];
        for(let j=from;j<to;j+=3)sample.push([...s.local(rig.P[j],rig.P[j+1]),rig.P[j+2]-s.z]);
        assert(sample.length>0);
        const b=bounds(sample);
        for(const item of items)minima[k]=min(minima[k],gap(b,item));
      }
    }
    const stat={id:s.id,frames:96,shopFaces:items.length,hands:minima.map(round)};
    report.desk.push(stat);
    verify(minima.every(d=>d>.014),'站班手部与柜面货样需实面复查',stat);
  }
}
// 远冠仍需有枝叶层，不能只剩闭合的外壳。用独立的地面枝位和开边识别，不绑定固定面数。
// 海柏的鳞梢从母枝网格的顶点和边上长出；逐个连通分量检查接点和风权。
{
  const point=(m,j)=>m.p.slice(j*3,j*3+3),key=q=>q.map(x=>x.toFixed(8)).join(',');
  const edgeKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
  const reportTrees=report.trees={far:[],cypress:[],green:0,blossom:0};
  const weight=w=>w>=1048576?.001+Math.floor((w-1048576)/65536)/24:w;
  const stamps=m=>{
    const num={};
    for(let i=0;i<m.w.length;i+=3){
      if(m.w[i]<1048576&&m.w[i+1]<1048576&&m.w[i+2]<1048576)continue;
      const stamp=Math.floor(m.w[i]/4096)%16;
      for(let k=i;k<=i+2;k++){
        const w=m.w[k];
        if(w<1048576||w>=2097152||Math.floor(w/4096)%16!==stamp||weight(w)<=.01||(m.m[k]&31)!==M.leaf)
          throw Error('树叶图层、材质或风量不匹配 '+[i,w,stamp]);
      }
      num[stamp]=(num[stamp]||0)+1;
    }
    return num;
  };
  for(let i=0;i<P.METRO3D.residentTrees.length;i++){
    const rec={i};
    for(const spring of [false,true]){
      const {end,key:seed,leaves,flower}=A.treePlan(i,false,spring,false);
      const m=model(m=>{
        for(let j=0;j<6;j++){
          const {tip,a,rad,wide,high}=end(j);
          m.sway=.001+4/24;
          A.crown(m,tip,a,rad,wide,high,leaves,seed+11*j,spring&&flower,false,i===3,false,i%3===1);
        }
      });
      const ink=stamps(m);
      if(!spring)rec.ink=ink;
      verify(ink[4]||ink[5]||ink[6],'远冠没有叶脉层',{i,spring});
      const edges=new Map();
      for(let j=0;j<m.m.length;j+=3){
        const points=[0,1,2].map(k=>key(point(m,j+k)));
        for(let k=0;k<3;k++){
          const a=edgeKey(points[k],points[(k+1)%3]);
          edges.set(a,(edges.get(a)||0)+1);
        }
      }
      const seams=Array.from(edges.values()).filter(n=>n===1).length;
      verify(seams>0,'远树冠上没有外伸枝梢',{i,spring});
      rec[spring?'spring':'summer']={edges:seams,faces:m.m.length/3};
      if(flower)reportTrees[spring?'blossom':'green']+=m.m.length/3;
    }
    // 分叉点以上的冬冠逐枝隔离，雪与冬芽必须接触承重枝，不能用别棵树或房屋替它们托住。
    const winter=A.treePlan(i,true,false,false);
    const root=winter.fork,ground=root[2],{detached}=require('./surface-contact.cjs');
    const counts=[0,0,0],loose=[];
    let snow=0,leaves=0,otherMaterial=0;
    for(let j=0;j<6;j++){
      const e=winter.end(j),m=new G.Mesh();
      if(i!==1)A.ladenArm(m,root,e,A.grove[i][2],winter.bark);
      else{
        m.stem(root,e.mid,.115,.072,winter.bark,M.bark,6);
        m.stem(e.mid,e.tip,.078,.037,winter.bark,M.bark,5);
      }
      m.stem(e.mid,e.branch,.051,.021,winter.bark,M.bark,4);
      const start=m.w.length;
      for(let k=0;k<3;k++){
        m.sway=.001+4/24;
        const before=m.w.length;
        A.winterSpray(m,i,j,e,k);
        counts[k]+=(m.w.length-before)/3;
      }
      for(let a=start;a<m.m.length;a+=3){
        const mat=m.m[a]&31;
        if(mat===M.leaf)leaves++;else if(mat===M.snow)snow++;else if(mat!==M.bark)otherMaterial++;
        for(let l=0;l<3;l++)assert(abs(weight(m.w[a+l])-(.001+4/24))<.000001,'冬枝、雪和末梢风量错位');
      }
      const gaps=detached(m.p.map((v,k)=>k%3===2?v-ground:v),.021);
      if(gaps.length)loose.push({j,n:gaps.length,first:gaps[0]});
    }
    rec.winter={counts,loose,snow,leaves};
    verify(counts.every(x=>x>0)&&!otherMaterial&&leaves>0&&leaves<rec.summer.faces&&snow>0&&!loose.length,
      '冬枝缺少落叶、芽雪和承托检查',rec);
    reportTrees.far.push(rec);
  }
  verify(reportTrees.blossom>reportTrees.green,'远处未保留春花',reportTrees);
  for(const winter of [false,true])for(const [i,tree]of P.SEAWALL.pines.entries()){
    const full=model(m=>P.seaTree112(m,tree,i,winter)),near=model(m=>P.seaTree112(m,tree,i,winter,true));
    const edges=[],roots=new Map(),nodes=new Map();
    for(let j=0;j<full.m.length;j+=3){
      if(![M.leaf,M.snow].includes(full.m[j]&31))continue;
      const ps=[0,1,2].map(k=>point(full,j+k));
      for(let k=0;k<3;k++)edges.push([ps[k],ps[(k+1)%3],full.w[j+k]]);
    }
    const find=x=>roots.get(x)===x?x:find(roots.get(x));
    for(let j=0;j<near.m.length;j+=3){
      const tri=[0,1,2].map(k=>{
        const p=point(near,j+k),id=key(p);
        if(!nodes.has(id)){roots.set(id,id);nodes.set(id,{p,w:near.w[j+k]});}
        return id;
      });
      roots.set(find(tri[1]),find(tri[0]));roots.set(find(tri[2]),find(tri[0]));
    }
    const groups=new Map();
    for(const [name,q]of nodes){
      const root=find(name);
      if(!groups.has(root))groups.set(root,[]);
      groups.get(root).push(q);
    }
    const onEdge=({p,w})=>edges.some(([a,b,w0])=>{
      if(weight(w)!==weight(w0)||weight(w)<=0)return false;
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
      const u=p[0]-a[0],v=p[1]-a[1],h=p[2]-a[2];
      const t=max(0,min(1,(x*u+y*v+z*h)/(x*x+y*y+z*z||1)));
      return (u-x*t)**2+(v-y*t)**2+(h-z*t)**2<1e-12;
    });
    const loose=[...groups.values()].filter(g=>!g.some(onEdge));
    const rec={i,winter,clusters:groups.size,loose:loose.length,faces:near.m.length/3,ink:stamps(near)};
    verify(Object.keys(rec.ink).length===4,'海柏近梢针叶层缺失',rec);
    verify(!loose.length&&near.w.every(w=>w>0),'柏枝悬起或近梢未随冠层摆动',{...rec,example:loose[0]?.[0]});
    reportTrees.cypress.push(rec);
  }
}
// 五处腹地与港内共用居民。把脚步与转身交给实际排班算法，近看双向逐边检查桌、柱、梁、帽和工具。
{
  const {PP:T,draw,ids}=require('./test-vellora-portrait-detail.cjs').load();
  const {box,tree,query}=require('./nearby-triangles.cjs');
  const env=vm.createContext({window:{PP:T},console,Date,performance});
  vm.runInContext(read('country3d').replace('  PP.COUNTRY3D =','  PP.qaShed=yard;PP.COUNTRY3D ='),env);
  vm.runInContext(read('coveRooms'),env);
  vm.runInContext(read('craftyards').replace('  P.CRAFTYARDS={','  P.qaGoods=(m,p,n,k)=>bits(m,fix(p,p.z),p,n,k);P.CRAFTYARDS={'),env);
  vm.runInContext(read('townLife'),env);
  const traffic=process.argv.includes('--crowded');
  const L=T.TOWNLIFE,stalls=report.stalls=[];
  for(const snowy of [false,true])for(const post of T.CRAFTYARDS.posts){
    const id=post.world,h=(u,v)=>T.DEST.bed(id,u,v),o={season:snowy?'winter':'summer',snowy,snow:snowy,t:0};
    const frames=[],m=new T.g3.Mesh();
    T.CRAFTYARDS.build(m,id,h,o);
    const frame=m.p.length;
    if(id!=='forest')T.qaShed(m,id,h,o);
    const stock=m.p.length;
    T.qaGoods(m,post,...({farm:[86,4],garden:[3,5],orchard:[7,4],pasture:[4,5],forest:[2,5]})[id]);
    assert(m.p.length>stock,'未加载满货时的实物 '+id);
    const point=i=>m.p.slice(i,i+3);
    for(let j=0;j<m.p.length;j+=9){
      const tri=box(point(j),point(j+3),point(j+6));
      if(tri.Z<post.z+.18)continue; // 脚下铺地、细碎柴草另有寻路检查。
      frames.push({...tri,label:(j<frame?'desk':j<stock?'shed':'stock')+':'+j/9});
    }
    const root=tree(frames);
    for(const person of post.ids){
      const index=ids.indexOf(person),p=L.byId[person];
      const at=+new Date(2026,6,18,p.start,31);
      const result={id,person,snowy,wall:frames.length,poses:0,cuts:0,byPart:{}};
      stalls.push(result);
      const routes=[[0,2.434],[2.882,1.326],[-2.882,1.326],[0,3.77,'commute']];
      if(traffic)routes.push([1.112,1.927],[-1.112,1.927],[2.661,-1.514],[-2.661,-1.514],[0,-2.317],[0,0,'stand']);
      for(const busy of [false,true])for(const [x,y,commute]of routes){
        const [u,v]=commute==='stand'?post.stand:post.uv(x,y),player={u,v,z:h(u,v)};
        T.METRO={ecology:{worker:()=>({duty:busy,active:busy})}};
        const base=11.373+x*3.41+(busy?135:0);
        L.actors(id,base-.2,at,{u:0,v:0,z:0});
        for(let j=0;j<=(traffic?26:16);j++){
          const t=base+(j<13?j*.155:2.841+(j-13)*5.769);
          const shift=+new Date(2026,6,18,busy?p.end:p.start,0)+(busy?1:-1)*Math.round(12+1889*j/(traffic?26:16));
          const actor=L.actors(id,t,commute==='commute'?shift:at,player,{port:{}}).find(a=>a.id===person);
          assert(actor,'未能按排班抵达 '+person);
          assert(Math.abs(actor.z-h(actor.u,actor.v))<1e-6,'坡地上班点与实际地面不一致 '+person);
          const {rig,batches}=draw(index,t,actor,{...o,player,remote:false});
          result.poses++;
          for(const {tpl,pos}of batches){
            const I=tpl.I;
            for(let j=0;j<I.length;j+=3){
              const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3;
              if(min(pos[a],pos[b],pos[c])>root.X||max(pos[a],pos[b],pos[c])<root.x||
                min(pos[a+1],pos[b+1],pos[c+1])>root.Y||max(pos[a+1],pos[b+1],pos[c+1])<root.y||
                min(pos[a+2],pos[b+2],pos[c+2])>root.Z||max(pos[a+2],pos[b+2],pos[c+2])<root.z)continue;
              const v=k=>[pos[k],pos[k+1],pos[k+2]];
              query(root,box(v(a),v(b),v(c)),block=>{
                const part=tpl!==rig.template?'tool':Object.keys(rig.ranges).find(k=>rig.ranges[k].from<=a&&a<rig.ranges[k].to);
                const key=part+' × '+block.label.split(':')[0];
                result.cuts++;
                const detail=result.byPart[key]||={count:0,t,x,y,busy,commute,yaw:actor.yaw,at:v(a),wall:block.label};
                detail.count++;
              });
            }
          }
        }
      }
      verify(!result.cuts,'田间工位里人物、物件与桌沿或上盖对穿',{person,id,snowy,cuts:result.cuts,parts:Object.keys(result.byPart)});
    }
  }
}
// 皮袋系在后腰。按实际衣片三角面取后腰这一圈，核对右手和袖口，不能只看手心中心坐标。
{
  const {draw,ids}=require('./test-vellora-portrait-detail.cjs').load();
  const {box,tree,query}=require('./nearby-triangles.cjs');
  const results=report.pouches=[];
  for(const name of ['farmer','herder','grower','coppice','netter','builder']){
    const index=ids.indexOf(name),q={name,poses:0,cuts:0,parts:{}};
    results.push(q);
    const plans=[['idle',{}],['walk',{walking:true,step:.89,pace:.84}],['work',{busy:true,working:true}],['talk',{talk:.62}]];
    for(const season of ['summer','winter'])for(const [kind,extra]of plans)for(let j=0;j<19;j++){
      const t=.419+j*.15917;
      const {rig}=draw(index,t,extra,{remote:false,season});
      const {P:pos,template:{I,P},ranges:r}=rig;
      const back=[],arm=[];
      const v=j=>[pos[j],pos[j+1],pos[j+2]];
      for(let j=0;j<I.length;j+=3){
        const a=3*I[j],b=3*I[j+1],c=3*I[j+2];
        if(a>=r.torso.from&&a<r.torso.to){
          if(min(P[a+1],P[b+1],P[c+1])<-.169&&min(P[a+2],P[b+2],P[c+2])<3.841&&max(P[a+2],P[b+2],P[c+2])>2.792)
            back.push(box(v(a),v(b),v(c)));
        }else if(a>=r.hand1.from&&a<r.hand1.to||a>=r.lower1.from&&a<r.lower1.to)
          arm.push({part:a>=r.hand1.from&&a<r.hand1.to?'hand':'sleeve',face:box(v(a),v(b),v(c))});
      }
      assert(back.length>0&&arm.length>0);
      const frame=tree(back);
      for(const {part,face}of arm)query(frame,face,other=>{
        q.cuts++;
        q.parts[kind+' '+part]??={t,season,hand:face.a,back:other.a};
      });
      q.poses++;
    }
    verify(!q.cuts,'右手或袖口穿过腰带背面的袋子',q);
  }
}
// 进站必须有整条落脚面。按正式台阶和岩花提交的三角形测，不能靠抽一组中心高度。
{
  const Q={...P,roots:[]},env=vm.createContext({window:{PP:Q},console,Date,performance});
  vm.runInContext(read('metroTerrain').replace('  PP.COVE={',
    '  PP.ledge={stopWall,stopSteps,shoreEdge}; PP.COVE={'),env);
  vm.runInContext(read('tideGardens').replace('  P.SEAWALL={',
    '  P.shore={seaCliff,herbBeds,banks}; P.SEAWALL={')
    .replace('const pos=(u,v,h=0)=>[u,v,C.floor(u,v)+h];',
      'const pos=(u,v,h=0)=>{const p=[u,v,C.floor(u,v)+h]; if([-.074,-.093,-.054,-.039].includes(h))P.roots.push(p);return p;};'),env);
  const {stopWall,stopSteps,shoreEdge}=Q.ledge,C=Q.COVE,{seaCliff,herbBeds,banks}=Q.shore;
  const walkway=report.stop=[];
  function clip(ps,k,a,d){
    const out=[];
    for(let j=0;j<ps.length;j++){
      const A=ps[j],B=ps[(j+1)%ps.length],l=(A[k]-a)*d,r=(B[k]-a)*d;
      if(l>=0)out.push(A);
      if((l>=0)!==(r>=0))out.push(A.map((v,i)=>v+(B[i]-v)*l/(l-r)));
    }
    return out;
  }
  // 第一块木板含边沿的半宽 1.67，抬高 .026，厚 .241，按最低的变形量另留 .016。
  const bridge=rows=>{
    let height=-Infinity;
    for(const {p}of rows){
      let ps=p;
      for(const [k,a,d]of [[0,.025,1],[0,1.248,-1],[1,-1.67,1],[1,1.67,-1]]){
        ps=clip(ps,k,a,d);
        if(!ps.length)break;
      }
      for(const q of ps)height=max(height,q[2]);
    }
    return height;
  };
  const local={local:C.stopLocal,z:0};
  for(const season of ['spring','summer','autumn','winter']){
    const m=model(m=>stopWall(m,season==='winter')),rows=faces(m,local);
    Q.roots.length=0;
    const rim=model(m=>{
      seaCliff(m,season,false);
      for(const near of [false,true])for(let j=12;j<banks.length;j++)herbBeds(m,j,season,near);
      seaCliff(m,season,true);
    });
    let foot=0,margin=Infinity,wind=0,tufts=0,maxGap=-Infinity;
    const weight=w=>w>=1048576?.001+Math.floor((w-1048576)/65536)/24:
      w>=524288?.001+Math.floor((w-524288)/32768)/24:w;
    for(const w of rim.w)wind=max(wind,weight(w));
    // 一簇根沿会横跨一至两条真实的网格边。逐端与沿边取样，以最高离地量检查穿土。
    for(let j=0;j<rim.w.length;j+=3){
      const w=rim.w[j];
      if(w<524288||w>=1048576||weight(rim.w[j+1])>.002)continue;
      const a=rim.p.slice(3*j,3*j+3),b=rim.p.slice(3*j+3,3*j+6);
      tufts++;
      for(let k=0;k<=30;k++){
        const [x,y,z]=a.map((u,i)=>u+(b[i]-u)*k/30);
        margin=min(margin,C.tidePath(x,y));
        maxGap=max(maxGap,z-C.floor(x,y));
      }
    }
    verify(tufts>0&&maxGap<=-.0169,'海边细草根沿悬空',{season,tufts,maxGap});
    const maxZ=bridge([...rows,...faces(rim,local)]);
    verify(maxZ>18.7&&maxZ<=19.0,'车站第一块踏板被石角、草或地基侵入',{season,maxZ});
    let hidden=0,maxLip=0;
    for(const [a,b,z]of stopSteps){
      for(let k=0;k<30;k++)for(let j=-28;j<=28;j++){
        const t=a+(b-a)*(k+.5)/30,v=shoreEdge(t,j/29),[x,y]=C.stopPoint(t,v);
        const top=scan(rows,t,v).at(-1)?.value;
        const h=C.walkZ(x,y),base=C.floor(x,y);
        if(base>z)hidden++;
        maxLip=max(maxLip,abs(h-max(top,base)));
        if(!Number.isFinite(top)||h!==max(z,base)||abs(h-max(top,base))>.052)
          throw Error('踩空、顶石或高度不同步 '+[season,t,v,h,top,base]);
        foot++;
      }
    }
    let approach=0;
    for(let i=-14;i<=14;i++){
      const t=stopSteps[0][0],v=shoreEdge(t,i/15);
      const [x,y]=C.stopPoint(t-.001,v),[a,b]=C.stopPoint(t+.001,v);
      approach=max(approach,abs(C.walkZ(a,b)-C.walkZ(x,y)));
    }
    verify(!hidden&&approach<.7,'横坡掩盖踏面、入站首步过高',{season,hidden,approach});
    for(const [x,y,z]of Q.roots){
      const d=C.tidePath(x,y);
      margin=min(margin,d);
      if(!C.inside(x,y)||z>C.floor(x,y)||d<.452)throw Error('路肩草越线或浮根 '+[x,y,z,d]);
    }
    verify(Q.roots.length>0&&wind>0&&wind<1,'草根或动态复核失效',{season,wind,margin});
    walkway.push({season,foot,hidden,maxLip:round(maxLip),approach:round(approach),
      bridge:round(maxZ),roots:Q.roots.length,margin:round(margin),tufts,maxGap:round(maxGap),wind:round(wind),faces:rim.p.length/9});
  }
}
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'structure.json'),JSON.stringify(report,null,2));
}
console.log('通光与漏缝',report.roofs.reduce((n,r)=>n+r.checks,0),'组  近景进出',report.near.reduce((n,r)=>n+r.rounds.length,0),'次  奶瓶',report.milk.n,'个  掌指',report.hands.length,'套');
if(issues.length)console.error(issues.slice(0,7));
assert.equal(issues.length,0);
