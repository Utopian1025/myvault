// 鱼在一段游线上的体长保持不变。岸边、冰下和回水潭按同一套水域承载判断。
// 一格平距折合 45 厘米，与追饵、提竿、图鉴一致。此模块只读水况，不推进时钟。
(function(){
  'use strict';
  const P=window.PP,{sin,cos,min,max,hypot,floor,atan2}=Math;
  // [鱼种、中心、长短半轴、朝向、角速度、游层、最多条数、可通过的体长上限]
  const coves={
    lake:[
      ['minnow',1.26,7.915,2.25,0.738,1.661,0.217,0.863,5,9],
      ['bitterling',-4.56,18.543,2.454,0.861,-0.795,0.151,1.836,4,7],
      ['crucian',0.745,19.173,2.843,1.499,0.131,-0.164,4.562,4,15],
      ['carp',1.777,17.875,3.341,1.481,-0.276,0.137,7.431,1,33],
      ['medaka',11.948,9.837,1.474,0.399,-0.554,0.278,0.564,5,4],
      ['minnow',31.125,10.219,2.41,0.831,0.41,-0.162,1.445,4,9],
      ['crucian',22,25.78,2.44,0.694,0.115,0.241,1.068,3,15],
      ['grass',19.464,12.532,3.454,2.164,-0.158,-0.131,5.132,1,42],
      ['carp',22.521,11.657,3.771,1.869,-0.056,-0.127,9.231,3,32],
      // 西南芦汀浅湾与内湖深槽。月色下才现身，与白天的鱼使用同一条候选、存量与退避规则。
      ['glowfish',22.277,27.33,1.45,.34,.103,.226,.647,3,9],
      ['mooneel',19.58,12.382,3.993,2.083,-.16,-.121,13.4,1,66],
      // 最后一段沿沉木下的泥沟觅食，游层数字是离床高度。
      ['loach',22.059,20.391,.867,.406,-.264,.221,.737,2,14]
    ],
    jungle:[
      ['darter',13.47,23.031,2.14,0.821,-0.53,0.228,1.153,2,17],
      ['medaka',21.454,20.947,1.218,0.284,0.464,0.268,0.561,5,4],
      ['minnow',29.937,27.685,1.848,0.559,0.407,0.199,0.991,4,9],
      ['crucian',38.052,23.754,1.695,0.589,-0.731,0.226,1.791,3,14]
    ],
    desert:[
      ['medaka',13.733,16.953,1.817,0.831,1.84,0.245,0.696,5,4]
    ],
    snow:[
      ['char',32,18,1.728,1.28,-0.598,0.173,3.591,1,23],
      ['icefish',32.58,17.62,1.536,0.617,-0.17,-0.249,1.858,2,13]
    ],
    antarctic:[
      ['silvercod',18.973,3.449,2.491,0.913,-0.17,0.205,2.046,2,32],
      ['icefish',24.31,6.547,1.58,0.817,0.189,-0.245,1.996,4,13]
    ]
  };
  const water=id=>id==='home'?'pond':id==='lake'||id==='desert'?'lake':
    id==='brook'||id==='jungle'?'river':id==='snow'||id==='antarctic'?'polar':'sea';
  const scale=(f,d,cm,allowed=f.size[1])=>min(allowed,max(f.size[0],min(f.size[1],cm||Math.round(f.size[0]+(f.size[1]-f.size[0])*d))));
  const active=(f,id,phase,season)=>f&&P.FISHDEX.active(f,water(id),phase,season);
  // 不在水面上随机撒点。每一道浅沟的进出口、最浅处和鱼体所需侧向空间
  // 由实际湖床和硬物碰撞复核。枯水时整群退出，下一帧不会沿岸反复显隐。
  function wander(id,t,phase,season,batch){
    const runs=coves[id];if(!runs)return;
    const surface=P.DEST.B[id].wl;
    // 偶尔穿过鱼群的访客替换同一条游线的一个位置。日历和世界种子一致，读档和转头不会重抽。
    const world=id==='lake'&&P.BIOME?.world?.();
    const day=world&&(P.G?.save?.econ?.metro?.day?.date??floor(world.slot/96));
    const gold=world&&phase==='dawn'&&P.WATERSHED.random(world.seed,day,81)<.15;
    const pink=world&&phase==='day'&&season==='spring'&&P.WATERSHED.random(world.seed,day,82)<.42;
    for(let j=0;j<runs.length;j++){
      const row=runs[j], [key,x,y,r,h,yaw,pace,deep,n,limit]=row,school=8+j;
      let species=key;
      if(key==='minnow'&&phase!=='day')species='medaka';
      else if(key==='crucian'&&phase==='night'&&j===2)species='yellowcat';
      else if(key==='bitterling'&&season==='autumn')species='medaka';
      else if(key==='grass'&&phase==='night')species='catfish';
      else if(key==='grass'&&gold)species='goldcarp';
      else if(key==='grass'&&id==='lake'&&season==='spring')species='mandarin';
      if(!active(P.FISHDEX.BY[species],id,phase,season))continue;
      const c=cos(yaw),s=sin(yaw),big=limit>21;
      const cold=season==='winter'&&id!=='jungle'&&id!=='desert';
      const speed=pace*(cold?.657:1);
      for(let i=0;i<n;i++){
        if(key==='loach'&&i&&!(world?.sites.lake.rain>.7))continue;
        const index=64+j*9+i,f=2.173*j+.784*i,beat=.619*t+f;
        const a=1.927*j+t*speed-i*(6.283185/n)+.055*sin(beat);
        const ca=cos(a),sa=sin(a),w=.041*cos(i*2.157);
        const u=x+(r+w)*c*ca-(h-w)*s*sa,v=y+(r+w)*s*ca+(h-w)*c*sa;
        const da=speed+.034045*cos(beat);
        const dx=(-(r+w)*c*sa-(h-w)*s*ca)*da,dy=(-(r+w)*s*sa+(h-w)*c*ca)*da;
        const surge=.384*sin(a*2+.53*f)+.76*sin(beat),amp=big?.273:.134;
        let z=surface-deep+surge*amp;
        const dz=amp*(.768*da*cos(a*2+.53*f)+.47044*cos(beat)),paceXY=hypot(dx,dy);
        let pitch=atan2(dz*.408,paceXY);
        if(key==='loach'){
          // 前后各看半个身长再取坡度，跨三角面时头部不会立刻转到下一块泥面的法线。
          const scale=.167/paceXY,forward=P.DEST.bed(id,u+scale*dx,v+scale*dy);
          const aft=P.DEST.bed(id,u-scale*dx,v-scale*dy);
          z=P.DEST.bed(id,u,v)+deep+.071*surge;
          pitch=atan2((forward-aft)*.408,.334);
        }
        batch.push({species:pink&&j===5&&i===1?'sakura':species,u,v,z,pitch,yaw:atan2(dy,dx),index,school,limit});
      }
    }
  }
  function select(id,batch,phase,season){
    const F=P.FISHERY,S=P.FISHDEX,r=F.reserve(id);
    const stock=Object.create(null),seen=Object.create(null),used=Object.create(null);
    for(let i=0;i<batch.length;i++){
      const p=batch[i],f=S.BY[p.species];p.index??=i;
      if(!active(f,id,phase,season))continue;
      const key=f.id;
      const a=stock[key]??=(P.BIOME?.fishing(id,f)||{presence:1,remaining:Infinity});
      if(a.closed)continue;
      const slot=seen[key]||0;
      if(p.reach)used[key]=(used[key]||0)+1;
      else seen[key]=slot+1;
    }
    let count=0;
    const index=Object.create(null);
    for(let i=0;i<batch.length;i++){
      const p=batch[i],f=S.BY[p.species],k=f?.id,a=stock[k];
      if(!a||a.closed)continue;
      const h=F.place(id,p);
      const limit=min(p.limit||154,F.room(h,f,r));
      if(limit<f.size[0])continue;
      const slot=index[k]||0;
      if(!p.reach){
        index[k]=slot+1;
        // 代表性个体不是新的鱼源。优先保留已能观察的觅食位，整条游线使用
        // 同一个序号。长时间带走、受惊和供氧下降会减少可见的同种个体。
        const share=a.presence*(.375+.625*min(r.adults,r.air*1.24));
        const quota=min(Math.ceil(a.remaining),max(1,Math.round((seen[k]+(used[k]||0))*share)));
        if(slot>=quota-(used[k]||0))continue;
      }
      const seed=.551+.372*sin(p.index*13.265+2.414);
      p.cm=scale(f,seed,p.lenCm,limit);p.size=p.cm/45;
      batch[count++]=p;
    }
    batch.length=count;
    return batch;
  }
  // 岩虾、螺、贝都留在各自的三角沙床上。格坐标、下三角/上三角、体长厘米、爬行方向。
  // 同面内切圆半径 .293 格，大于螯尖、尾端和爬行量。倾角沿坡向，摆尾则沿等高线。
  const gravel={
    lake:[[23,19,1,10,-1],[21,23,1,5.7,1],[20,19,-1,11,1],[22,17,-1,6.4,-1],[24,22,-1,9,1]],
    beach:[[30,4,-1,10,1],[25,8,1,8,-1],[22,4,-1,9,-1],[27,2,1,9,1],[29,6,1,11,1]],
    sea:[[14,9,-1,10,-1],[9,13,1,8,1],[5,9,1,11,1],[11,7,1,9,-1],[13,11,1,9,-1]]
  };
  const gravelBeds=Object.create(null),ZK=2.83/1.155;
  function bank(id,[x,y,half,cm,dir],i){
    const d=half===1?Math.SQRT1_2:1-Math.SQRT1_2,u=x+d,v=y+1-d,at=P.DEST.bed;
    const z=at(id,u,v),gx=(at(id,u+.125,v)-z)*8,gy=(at(id,u,v+.125)-z)*8;
    const slope=hypot(gx,gy),pitch=Math.atan(dir*slope/ZK),yaw=atan2(dir*gy,dir*gx);
    const species=id==='lake'?(i%2?'snail':'crayfish'):(i%2?'mussel':'shrimp');
    return {u,v,z,cm,species,yaw,pitch,gain:ZK/cos(pitch),slope:dir*slope,depth:P.DEST.depth(id,u,v)};
  }
  function substrate(id,t,phase,season,emit,namesOnly=false){
    if(!gravel[id])return;
    const F=P.FISHERY,A=P.AQUA,r=F.reserve(id);
    if(r.air<.094||r.depth<.093)return;
    const sites=gravelBeds[id]??=gravel[id].map((site,i)=>bank(id,site,i));
    const cray=id==='lake'&&P.FISHDEX.BY.crayfish;
    let quota=0;
    if(cray&&active(cray,id,phase,season)){
      const a=P.BIOME?.fishing(id,cray);
      if(!a)quota=3;
      else if(!a.closed)quota=min(Math.ceil(a.remaining),max(1,Math.round(a.presence*3*(.375+.625*min(r.adults,r.air*1.24)))));
    }
    for(let i=0;i<sites.length;i++){
      const site=sites[i],{species,cm,pitch,yaw}=site;
      if(site.depth<.68)continue;
      if(species==='crayfish'){
        if(!quota||cm>F.room(F.place(id,site),cray,r))continue;
        quota--;
      }
      // 接桥上只查询真实沙床将使用的种类，保留同一套水位和存量筛选，不提前生成全部外壳。
      if(namesOnly){emit(species);continue;}
      const phase0=t*3+i,pose={lod:1,pitch,phase:phase0,wag:i%2?0:.042},len=cm/45;
      A.swim?.(species,pose,len,t,i);
      const crawl=species==='mussel'?0:(species==='snail'?.012:.029)*sin((i%2?.142:.68)*t+1.114*i);
      // 倾斜后竖直顶点到底床的距离按 1/cos(pitch) 放大，留住实壳最低点。
      const z=site.z+site.slope*crawl-(A.tpl?.(species,1)?.base??-.14)*len*site.gain;
      emit(species,site.u+cos(yaw)*crawl,site.v+sin(yaw)*crawl,z,yaw,len,pose);
    }
  }
  P.RIVER_LIFE={wander,select,substrate,water,active,scale,coves};
})();
