// node scripts/test-tidewater-shore.cjs [输出目录] [sea,beach] [--winter]
// 19 地的海面独立审查。分别测本地实景和已经烘进航图的低模，不把树冠和水片本身当成岸。
// 岩壁和瀑布的视觉厚度仍须在飞行、站桥、升降机和列车上复核，几何筛查不判定美术优劣。
'use strict';
require('node:os').setPriority(16);
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {abs,min,max,hypot,atan2,round,floor}=Math;
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','aqua3d','fishdex','angling','harbor3d','airways','tideway'])load('js/'+n);
const [out,list,...flags]=process.argv.slice(2),winter=[list,...flags].includes('--winter');
const {A}=require('./inspect-airways.cjs')(),D=P.DEST,T=P.TIDEWAY,M=P.g3.MAT,W=T.WATER;
const opts={season:winter?'winter':'summer',snow:winter,deco:[],finishes:{},furn:[]};
const wet=new Set([M.water,M.lake,M.pwater]);
const dry=new Set(['tile','plank','stone','grass','soil','snow','pgrass','pstone','pplank','pdirt','psand','psnow','pbrick','prock','rock','moss'].map(m=>M[m]));
const ids=list&&!list.startsWith('--')?new Set(list.split(',')):null;
const summary={season:opts.season,WATER:W,islands:[]};
const q=n=>round(n*1e4)/1e4,xyz=(...a)=>a.map(q),slot=(x,y)=>floor(x)*1024+floor(y);
const side=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(a-x)*(v-y);
const K=A.K;
function measure(s,near,mesh){
  const ice=!!D.B[s.id]?.ice,water=s.id?D.waterBounds(s.id):[24,24,26.5,P.FORT.LAKE.z];
  const level=water?.[3]??null;
  // 航图 xyz 是相对本地原点的有符号短整数。投影 z 已经换算过一次。
  const shell=A.shells.get(s),n=near?mesh.p.length/9:shell.faces.length/3;
  const nodes=new Int16Array(shell.nodes.buffer,shell.nodes.byteOffset,shell.nodes.byteLength/2);
  const pos=near?i=>[mesh.p[3*i],mesh.p[3*i+1],mesh.p[3*i+2]]:i=>{
    const j=shell.faces[i]*6;
    return [nodes[j]/128+24,nodes[j+1]/128+24,nodes[j+2]*K/128];
  };
  const mat=near?i=>mesh.m[i]&31:i=>shell.nodes[shell.faces[i]*12+11]&31;
  const solids=new Map(),edges=new Map(),bands=new Map(),chutes=[];
  let low=Infinity,below=0,area=0,wetArea=0,under=0,top=0,iceArea=0,fall=0;
  const pointKey=p=>round(p[0]*1e5)+','+round(p[1]*1e5);
  function edge(a,b,c){
    const p=pointKey(a),r=pointKey(b);
    if(p===r)return;
    const k=p<r?p+'|'+r:r+'|'+p;
    if(!edges.delete(k))edges.set(k,[a,b,c]);
  }
  for(let i=0;i<n*3;i+=3){
    const m=mat(i),w=wet.has(m)||ice&&m===M.pice;
    if(!w&&!dry.has(m))continue;
    const a=pos(i),b=pos(i+1),c=pos(i+2);
    const d=side(a,b,c),pa=abs(d)*.5,h=min(a[2],b[2],c[2]),H=max(a[2],b[2],c[2]);
    if(w){
      low=min(h+s.h,low);
      if(h+s.h<W-.095){below++;if(H+s.h<W-.095)under+=pa;}
      if(H-h>.075)fall++;
      if(pa<1e-9||H-h>.075)continue;
      const elev=q(s.h+(h+H)*.5);
      const key=m+'/'+elev;
      bands.set(key,(bands.get(key)||0)+pa);
      if(m===M.pice)iceArea+=pa;else wetArea+=pa;
      if(level==null||abs(h-level)>.075||abs(H-level)>.075)continue;
      if(m===M.water){chutes.push([a,b,c,d]);continue;}
      // 冰面只统计恰好处在水位的平面，去掉上方斜放的蓝冰碎片。
      if(near&&max(abs(h-level),abs(H-level))>.0001)continue;
      area+=pa;top++;
      edge(a,b,c);edge(b,c,a);edge(c,a,b);
    }else if(pa>1e-9&&level!=null){
      // 二维栅格粗筛，再用三角形重心坐标算实际支承面高度。
      for(let x=floor(min(a[0],b[0],c[0]));x<=max(a[0],b[0],c[0]);x++){
        for(let y=floor(min(a[1],b[1],c[1]));y<=max(a[1],b[1],c[1]);y++){
          const k=slot(x,y);
          let bin=solids.get(k);if(!bin)solids.set(k,bin=[]);
          bin.push(i);
        }
      }
    }
  }
  function highest(p,ceiling){
    let z=-Infinity;
    for(const i of solids.get(slot(...p))||[]){
      const a=pos(i),b=pos(i+1),c=pos(i+2);
      const d=side(a,b,c),u=side(b,c,p)/d,v=side(c,a,p)/d,w=1-u-v;
      if(min(u,v,w)<-1e-5)continue;
      const h=u*a[2]+v*b[2]+w*c[2];
      if(h<=ceiling)z=max(z,h);
    }
    return z;
  }
  // 岸外没有齐平陆地的边，量足底高差、方位、距最近的高岸。竖直的水墙不作支承。
  const sectors=new Map(),alert=[],edgesQA=[];
  let coast=0,exposed=0,unsupported=0,vertical=0,spill=0;
  for(const [a,b,c] of edges.values()){
    const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5,dx=b[0]-a[0],dy=b[1]-a[1],span=hypot(dx,dy);
    const sign=side(a,b,c)>0?1:-1;
    const probe=d=>[x+d*sign*dy/span,y-d*sign*dx/span];
    const at=highest(probe(0),level+1.3);
    const hull=highest(probe(-.035),level+1.3);
    const dryNear=highest(probe(.092),level+1.3);
    const dryFar=highest(probe(.349),level+1.3);
    const rooted=Number.isFinite(hull);
    coast+=span;
    if(!rooted)unsupported+=span;
    // 流槽开始于水线内侧，末端没入外海。只在实际顶面接住这条边时才剔除，不按方位硬编码。
    if(chutes.some(([a,b,c,d])=>min(side(a,b,[x,y])/d,side(b,c,[x,y])/d,side(c,a,[x,y])/d)>-1e-6)){
      spill+=span;continue;
    }
    if(max(at,hull,dryNear)>level-.135||dryFar>level+.08)continue;
    exposed+=span;
    if(flags.includes('--profile'))edgesQA.push({p:xyz(x,y),span:q(span),at:q(at),in:q(hull),out:q(dryNear),A:a,B:b});
    const drop=level-max(at,hull,dryNear,W-s.h);
    vertical=max(vertical,drop);
    const head=atan2(y-water[1],x-water[0]),octant=('E SE S SW W NW N NE').split(' ')[(round(head*4/Math.PI)+8)%8];
    const sec=sectors.get(octant)||{length:0,drop:-Infinity};
    sec.length+=span;
    if(drop>sec.drop){sec.drop=drop;sec.xy=xyz(x,y);}
    sectors.set(octant,sec);
    if(span>.12&&drop>.27)alert.push({span:q(span),xy:xyz(x,y),drop:q(drop),bearing:q(head)});
  }
  const bounds=[2,4,7,10,13,16,19,22.7];
  const former={projected:0,visible:0,unsupported:0};
  // 复现旧版局部海面在视点高于本地水位时沿径向展开 28 格的范围。明确标为旧版基线，
  // 不用它推断当前的片元可见性。以实际断面顶点着色参数筛选，只有三座潮岛应有该层。
  if(near&&level!=null)for(let i=0;i<mesh.w.length;i+=3){
    if(mat(i)!==M.lake||max(-mesh.w[i],-mesh.w[i+1],-mesh.w[i+2])<33)continue;
    const p=[pos(i),pos(i+1),pos(i+2)],h=p.map((v,j)=>-mesh.w[i+j]-32);
    const project=(v,r)=>{
      const u=v[0]-water[0],y=v[1]-water[1],dist=hypot(u,y)||1;
      return [v[0]+r*u/dist,v[1]+r*y/dist];
    };
    const verts=p.map((v,j)=>project(v,h[j]));
    former.projected+=abs(side(...verts))*.5;
    // 每条边只有一片三角形靠着水面轮廓，沿半径采样梯形面积。
    const roots=p.filter((_,j)=>h[j]===0);
    if(roots.length!==2)continue;
    const [a,b]=roots,mid=[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
    let l=0;
    for(const end of bounds){
      const r=(l+end)*.5,nearA=project(a,l),nearB=project(b,l),farA=project(a,end),farB=project(b,end);
      const x=min(1,max(0,(r-1.25)/(22.7-1.25)));
      const tint=1-x*x*(3-2*x);
      const area=(abs(side(nearA,nearB,farA))+abs(side(nearB,farA,farB)))*.5*tint;
      former.visible+=area;
      if(highest(project(mid,r),level+1.3)===-Infinity)former.unsupported+=area;
      l=end;
    }
  }
  return {faces:n,water:q(wetArea),ice:q(iceArea),low:isFinite(low)?q(low):null,below,submerged:q(under),inclines:fall,
    topFaces:top,area:q(area),bank:q(coast),open:q(exposed),spill:q(spill),outside:q(unsupported),drop:q(vertical),
    sectors:Object.fromEntries(Array.from(sectors,([k,v])=>[k,{...v,length:q(v.length),drop:q(v.drop)}])),
    ...(edgesQA.length?{edgesQA}:{}),severe:alert.sort((a,b)=>b.drop-a.drop).slice(0,12),
    layers:Array.from(bands).sort((a,b)=>b[1]-a[1]).slice(0,7).map(([k,v])=>[k,q(v)]),
    ...(former.projected?{former:Object.fromEntries(Object.entries(former).map(([k,v])=>[k,q(v)]))}:{})};
}
// 水幕从港内潮位连续落至总海面。只保留连通面，水珠不能代替真正通到底的水幕。
function checkMouths(s,st){
  const harbor=P.HARBOR3D,profile=[],gear=[];
  for(let k=0;k<=154;k++){
    profile.push(harbor.cruise(k/154));
    const p=T.bridge(st,st.length*k/154);
    gear.push(A.toLocal(s,p.x,p.y,p.z));
  }
  const m=new P.g3.Mesh();
  P.METRO3D.tideLip(m,samples);
  const rows=[],id=new Map(),links=[];
  const root=k=>links[k]===k?k:(links[k]=root(links[k]));
  const key=p=>p.map(q).join(',');
  let boat=Infinity,berth=Infinity,bridge=Infinity,under=0;
  for(let i=0;i<m.p.length;i+=9){
    const wp=m.m[i/3]===M.water;
    const a=m.p.slice(i,i+3),b=m.p.slice(i+3,i+6),c=m.p.slice(i+6,i+9);
    for(const p of [a,b,c,[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3]]){
      const [x,y,z]=p;
      berth=min(berth,hypot(x-s.launch.u,y-s.launch.v,(z-s.launch.z)/K));
      for(const [u,v,h] of gear)bridge=min(bridge,hypot(x-u,y-v,(z-h)/K));
      if(z>-2.8)for(const at of profile)boat=min(boat,harbor.clearance(at,x,y));
      if(z+s.h<W-.095)under++;
    }
    if(!wp)continue;
    const k=rows.length;
    links[k]=k;rows.push([a,b,c]);
    for(const v of rows[k]){
      const code=key(v),other=id.get(code);
      if(other!==undefined)links[root(k)]=root(other);
      id.set(code,k);
    }
  }
  const pools=new Map();
  for(let i=0;i<rows.length;i++){
    const k=root(i),g=pools.get(k)||{n:0,top:-Infinity,base:Infinity};
    g.n++;
    for(const [x,y,z] of rows[i]){
      if(z>=g.top){g.top=z;g.inlet=xyz(x,y);}
      if(z<=g.base){g.base=z;g.mouth=xyz(x,y);}
    }
    pools.set(k,g);
  }
  const through=Array.from(pools.values()).filter(g=>g.top>-.043&&g.base+s.h<W-.056);
  assert(through.some(g=>g.inlet[1]<20)&&through.some(g=>g.inlet[1]>30),'南、北两个出口都要有连续的接海水帘');
  // 每条接海水束逐层剖切。沿流向和两侧投影，防止正面很宽、转过去只剩一条线。
  for(const g of through){
    const impact=P.METRO3D.breakers[g.inlet[1]>20?1:0];
    g.sections=[];
    const v=g.inlet[0]-24,w=g.inlet[1]-24,l=hypot(v,w),a=v/l,b=w/l;
    for(const z of [-6,-21,-47,W-s.h]){
      const points=[];
      for(let i=0;i<rows.length;i++)if(pools.get(root(i))===g){
        for(let j=0;j<3;j++){
          const p=rows[i][j],r=rows[i][(j+1)%3];
          if((p[2]<z)===(r[2]<z))continue;
          const t=(z-p[2])/(r[2]-p[2]),x=p[0]+(r[0]-p[0])*t,y=p[1]+(r[1]-p[1])*t;
          points.push([x*a+y*b,-x*b+y*a]);
        }
      }
      const span=i=>q(max(...points.map(p=>p[i]))-min(...points.map(p=>p[i])));
      const front=span(0),side=span(1);
      assert(points.length>=6&&front>.061&&side>.064,'侧看水幕过薄 '+[z,front,side]);
      g.sections.push({z,front,side});
      if(z===W-s.h){
        const d=points.map(([x,y])=>hypot(x*a-y*b-impact[0],x*b+y*a-impact[1]));
        g.impact={center:xyz(...impact),inner:q(min(...d)),outer:q(max(...d)),n:d.length};
        assert(g.impact.inner<.28&&g.impact.outer<1.1,'水幕落点没有进入外海冲沫 '+d);
      }
    }
  }
  assert(boat>1.1&&berth>5.1&&bridge>5.1,'新增岩堰离现有船或栈桥过近');
  return {faces:m.p.length/9,fragments:rows.length,through,boat:q(boat),berth:q(berth),bridge:q(bridge),under};
}
let samples;
const record=P.METRO3D.tideLip;
P.METRO3D.tideLip=(m,rim)=>{samples=rim;return record(m,rim);};
for(const s of A.all){
  if(ids&&!ids.has(s.key))continue;
  const st=T.stops.find(t=>t.key===s.key),level=s.id?D.waterBounds(s.id)?.[3]:P.FORT.LAKE.z;
  const entry={key:s.key,h:s.h,level:level??null,above:level!=null?q(level+s.h-W):null};
  if(st){
    const b=T.bridge(st,st.length);
    entry.tower=xyz(...A.toLocal(s,b.x,b.y,b.z));
    entry.towerOverLake=level!=null?q(b.z-s.h-level):null;
  }
  const lower=P.ISLE_ROOTS.waterline(s.key);
  if(lower!=null)assert.equal(s.h+lower,W,s.key+' 岛底海面与铁路世界不一致');
  const m=s.id?D.build(s.id,opts):P.FORT.build(opts);
  entry.near=measure(s,true,m);
  entry.far=measure(s,false);
  const n=entry.near,f=entry.far;
  assert(Number.isFinite(n.area+f.area));
  if(['desert','metro','antarctic'].includes(s.key))assert(n.open<.042,s.key+' 仍有脱离岸边的截口');
  if(s.key==='jungle')assert(n.sectors.W===undefined&&n.open<2.2,'水流只在东侧瀑布外泄');
  if(s.key==='metro'){
    console.log('溢流边',n.spill,'露出',n.open,'高差',n.drop);
    entry.mouths=checkMouths(s,st);
    assert.equal(P.METRO3D.seaDrop,entry.above);
    assert(n.low>=W-.38&&n.low<W-.051,'最下方水花没碰到外海');
    assert(n.spill>.73&&n.spill<5,'两道槽口合计流宽异常');
  }
  summary.islands.push(entry);
  console.log(s.key,[entry.above,n.water,n.low,n.open,n.drop,n.former?.unsupported,f.water,f.low,f.open].map(x=>x??'-').join(' '));
}
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(summary,null,2));
}
assert(summary.islands.length===(ids?.size||22));
assert.equal(summary.islands.filter(s=>s.near.submerged>.2||s.far.submerged>.2).length,0,'检查漂到海平面以下的水平水片');
