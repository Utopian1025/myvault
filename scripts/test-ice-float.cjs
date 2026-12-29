// node scripts/test-ice-float.cjs OUT
// 独立角色，正式鱼线端点。由三角面反求绕线圈中心、冰内缘、浪峰，不借助构造函数中的尺寸表。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/float');
const {P,step,M}=require('./shared-pose-fixture.cjs')(),K=2.83/1.155;
const tone={};
const stats={arcError:0,sections:0,threadFaces:0,poses:0,faces:0,angles:0,wire:0,slack:0,wetRadius:1,waveRadius:0,
  night:0,luminous:0,dryTip:1,maxOpen:0,maxIce:0,minSign:1,minTip:1,ringDrift:0,shoreRings:0,species:0,iceMasks:[]};
const xy=([x,y,z])=>[K*x,K*y,z];
const minus=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
const norm=v=>Math.hypot(...v);
const masks=new Map(),tips=[];
for(const ice of [false,true])for(const site of [0,1,2])for(let wind=0;wind<=1;wind+=.5)for(let k=0;k<8;k++){
  const yaw=k*Math.PI/4;
  stats.angles++;
  for(const [ph,dip,t] of [['wait',0,0],['wait',.04,1.03],['nibble',.12,5.76],['bite',.24,21.13],['bite',.4,24.501]]){
    const u=22.317+site*1.219,v=21.842-site*.229,z=ice?.4:-1.2,bob={u,v,z,ice,dip,ph};
    const anchor=[u,v,z+.3-dip],mesh=new M.Mesh();
    mesh.at(1,2,3).pk(472);mesh.sway=.56;
    const rough=new Set(),tri=mesh.tri;
    mesh.tri=function(...a){rough.add(this.p.length);return tri.apply(this,a);};
    P.AQUA.bobber(mesh,bob,t,{wind,windYaw:yaw,night:false});
    assert.deepEqual([mesh.ox,mesh.oy,mesh.oz,mesh.pick,mesh.sway],[1,2,3,472,.56]);
    const {p,n,m,w}=mesh,N=p.length/9,inv=new Set(),ring=[];
    assert(N>260&&N<=(ice?1000:550),N+' 面');
    assert.equal(p.length,n.length);
    assert(!m.some(k=>k!==M.MAT.flat)&&!w.some(k=>k!==0),'意外拾取、发光或风动标记');
    // 同一浮力、鱼线、波纹及冰孔，只替换夜标的可见漆段。逐顶点校验最深咬钩时的水线。
    const night=new M.Mesh();P.AQUA.bobber(night,bob,t,{wind,windYaw:yaw,night:true});
    assert.deepEqual(night.p,p);assert.deepEqual(night.n,n);
    let points=0;
    for(let j=0;j<night.m.length;j++){
      if(night.m[j]===M.MAT.flat)continue;
      assert.equal(night.m[j],M.MAT.glow);
      const h=night.p[j*3+2]-z;
      assert(h>.014,'夜标潜入水面');stats.dryTip=Math.min(stats.dryTip,h);
      points++;
    }
    assert(points===252||points===324,'夜标范围异常');
    stats.night++;stats.luminous+=points/3;
    stats.poses++;stats.faces+=N;
    if(ice)stats.maxIce=Math.max(stats.maxIce,N);
    else stats.maxOpen=Math.max(stats.maxOpen,N);
    let cut=null,top=-1,minWater=1,maxWave=0;
    for(let i=0;i<p.length;i+=9){
      const a=p.slice(i,i+3),b=p.slice(i+3,i+6),c=p.slice(i+6,i+9);
      if(cut==null&&Math.min(a[2],b[2],c[2])<z-.21)cut=i;
      const normal=cross(xy(minus(b,a)),xy(minus(c,a))),length=norm(normal);
      assert(length>1e-12,'零面积或坐标异常 '+JSON.stringify({i,a,b,c}));
      for(let j=0;j<9;j+=3){
        const v3=p.slice(i+j,i+j+3),vn=n.slice(i+j,i+j+3),sign=dot(normal,vn)/length;
        assert(Math.abs(norm(vn)-1)<1e-5&&sign>.016,'法线朝内 '+JSON.stringify({i,j,sign,a,b,c}));
        stats.minSign=Math.min(stats.minSign,sign);
        const r=Math.hypot(v3[0]-u,v3[1]-v),h=v3[2]-z;
        if(cut==null){
          if(Math.abs(h-.019)<1e-6&&r>.2)minWater=Math.min(minWater,r);
          assert(r<.628&&h<.25&&h>-.021,'冰块外翻或悬空');
        }else if(rough.has(i)){
          if(ice)maxWave=Math.max(maxWave,r);
          assert(h>0&&h<.09,'漂体偏离水线 '+r+' '+h);
        }else{
          assert(r<.179,'倾角使木漂接近冰口');
          if(Math.abs(norm(xy(minus(v3,anchor)))-.032*K)<1e-6){
            const key=v3.join(':');if(!inv.has(key)){ring.push(v3);inv.add(key);}
          }
          top=Math.max(top,h);
        }
      }
    }
    assert(cut!=null&&ring.length>=10,'未找到漂脚与绕线圈');
    const center=anchor.map((_,k)=>ring.reduce((x,q)=>x+q[k],0)/ring.length);
    stats.ringDrift=Math.max(stats.ringDrift,norm(minus(center,anchor)));
    assert(top>.285,'咬钩后示标不可见');
    stats.minTip=Math.min(stats.minTip,top);
    if(ice){
      assert(cut>0&&minWater<.36&&minWater>.29&&maxWave>0&&maxWave<minWater-.006,'波纹跨过冰缘 '+JSON.stringify({minWater,maxWave}));
      stats.wetRadius=Math.min(stats.wetRadius,minWater);
      stats.waveRadius=Math.max(stats.waveRadius,maxWave);
      const mask=p.slice(0,cut).join('/');
      if(!masks.has(site))masks.set(site,mask);
      assert.equal(mask,masks.get(site),'冰屑随鱼讯跳动');
      stats.shoreRings++;
    }else assert.equal(cut,0);
    if(wind===.5&&site===0&&k===0)tips.push({bob,anchor});
  }
}
assert(stats.ringDrift<1e-10);
assert.equal(new Set(masks.values()).size,3,'不同落点共用冰口轮廓');
stats.iceMasks=[...masks.values()].map(v=>require('node:crypto').createHash('sha256').update(v).digest('hex').slice(0,16));
// 普通水面与冰面均取常态和最深下沉。鱼线末端与绕线圈相交，无须硬改动画进度。
for(const species of Object.keys(P.SPECIES)){
  stats.species++;
  for(const {bob,anchor} of tips.filter(q=>q.bob.dip===0||q.bob.dip===.4)){
    const {a}=step(species,'rod',1,.61,{}, {bob,override:{fish:{ph:bob.ph,t0:0,...bob}}});
    assert(a.bob&&a.tip,species+' 没有持杆');
    assert.equal(!!a.iceLine,!!bob.ice);
    const line=new M.Mesh();
    P.EQUIPMENT.draw(line,{frame:a.frame,objects:[],lines:[],tip:a.tip,bob:a.bob,iceLine:a.iceLine});
    const {p,n}=line;assert.equal(p.length,19*6*18);
    const world=j=>xy(p.slice(3*j,3*j+3));
    // 读每一截实线的 6 个顶点，检查圆度、朝向、两端、悬垂和相邻段拼接。
    const tip=xy(P.EQUIPMENT.world(a.frame,a.tip)),end=xy(anchor),len=norm(minus(end,tip)),sag=Math.min(1.72,.047*len);
    const shade=line.c.slice(-54).map(v=>Math.round(v*255)).join('/');
    const k=bob.ice?'ice':'lake';if(tone[k])assert.equal(tone[k],shade);tone[k]=shade;
    for(let i=0;i<=19;i++){
      const t=i/19,ref=tip.map((v,k)=>v+(end[k]-v)*t);
      ref[2]-=4*sag*t*(1-t);
      let lo=1,hi=0;
      const center=[0,0,0];
      for(let j=0;j<6;j++){
        const root=(Math.min(i,18)*6+j)*6;
        const v=world(root+(i===19?2:0)),r=norm(minus(v,ref));
        if(i>0&&i<19)assert.deepEqual(v,world(root-36+2),'两段鱼线没有共用同一环');
        lo=Math.min(lo,r);hi=Math.max(hi,r);
        for(let k=0;k<3;k++)center[k]+=v[k]/6;
      }
      const expected=.00461+.00457*Math.min(1,5*t);
      assert(hi<=.0092&&lo>.0046&&hi-lo<1e-8&&Math.abs(hi-expected)<1e-8,'实线被压扁或过粗');
      stats.arcError=Math.max(stats.arcError,norm(minus(center,ref)));
      stats.sections++;
    }
    for(let i=0;i<p.length;i+=9){
      const j=i/3,nor=cross(minus(world(j+1),world(j)),minus(world(j+2),world(j)));
      assert(dot(nor,n.slice(i,i+3))>0,'鱼线翻面');
      stats.threadFaces++;
    }
    const err=norm(minus(a.bob,anchor));
    assert(err<1e-6,species+' 鱼线绕圈错位');
    stats.wire++;stats.slack=Math.max(stats.slack,err);
  }
}
// 一次取帧只隔 8 到 420 毫秒。慢速跨岛会自然清旧动画，不能据此宣称快速过门也会释放钓竿。
const crossings=[];
for(const [a,b] of [['lake',null],[null,'lake'],['lake','antarctic'],['antarctic','sea']]){
  for(const dt of [.008,.016,.048,.126,.419,.838]){
    const fp={p:{}},step=(t,kind,id)=>P.TRAVEL_KIT.stateOf(fp,{t,kind,dur:0},id);
    const start=step(11,'rod',a),stop=step(11+dt,'hand',b);
    assert(start.fishing&&start.lineOut===1&&!start.winding);
    crossings.push({a,b,dt,pending:stop.lineOut,gesture:stop.winding});
    const next=step(12.4,'fish',b),first=step(12.42,'hand',b),mid=step(12.64,'hand',b),end=step(12.85,'hand',b);
    assert(next.fishing&&first.winding&&first.lineOut===1&&mid.lineOut>.3&&mid.lineOut<.65&&!end.lineOut&&!end.winding,'本地正常收线丢动作');
  }
}
stats.crossings=crossings;
assert.equal(stats.species,45);
assert(stats.arcError<1e-8&&tone.ice!==tone.lake);
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'float.json'),JSON.stringify(stats,null,2)+'\n');
console.log('冰孔、鱼线、跨岛动作',stats.angles,stats.wire,crossings.length);
assert(crossings.every(row=>!row.gesture&&!row.pending),'新岸的第一帧仍在收上一处钓线');
