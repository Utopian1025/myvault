// 只有抵达西隘才为纵谷分配几何。预取相邻的石门或载具落点，越过下个转角回收上一片。
// 传入工人线程的是项目自带的建模模块和层号。存档、输入和选择状态全部留在主线程。
(function loadDepthCache(){
  'use strict';
  const P=window.PP,D=P.DEPTH_LAND,G=P.g3;
  // 石门两侧曾使用各自气候的土色，接合处留下笔直一刀。沿实际石槛与脚印渐变，
  // 两边共用同一条矿脉，出门后仍保留各自的干湿、土质及岩层。
  function patina(B,L,m,count){
    const D=B.DEPTH_LAND,M=B.g3.MAT,{abs,cos,sin}=Math;
    for(const door of L.doors){
      if(door.cable)continue;
      const warm=L.index===6||L.index===7,grove=L.index===4||L.index===0;
      const rim=B.g3.hex(warm?'#745450':grove?'#535d4c':'#56575a');
      const side=B.g3.hex(warm?'#705352':grove?'#465843':'#41554f');
      const path=B.g3.hex(warm?'#a0776a':grove?'#80725a':'#93806c');
      for(let j=0;j<count;j++){
        const tide=(L.index===5||L.index===6)&&m.w[j]>=262144&&m.w[j]<327680&&m.m[j]%32===M.soil;
        if(m.w[j]!==-995&&m.w[j]!==-992&&!tide)continue;
        const type=m.m[j]%32,soil=type===M.soil||type===M.grass;
        if(!soil&&type!==M.rock)continue;
        const a=j*3,x=m.p[a],y=m.p[a+1],z=m.p[a+2]-door.z;
        if(abs(y-door.y)>11||abs(x-door.x)>11||z<-.92||z>door.height+3.42)continue;
        const u=D.away(door,x,y),v=D.along(door,x,y);
        if(abs(v)>door.radius+1.65||u<-.272)continue;
        const wind=sin(x*.912+y*.477)+.492*cos(x*.637-y*1.792);
        const s=D.ease(6.282+.737*wind,.742,u);
        if(!s)continue;
        const b=1.-D.ease(.414,2.617+.449*wind,abs(v+.371*wind));
        const shade=(soil?.987:.914)+.076*wind+.078*sin(z*.79+.63*y)-.161*D.ease(1.833,4.13,abs(v));
        for(let i=0;i<3;i++){
          const c=soil?side[i]+(path[i]-side[i])*b:rim[i];
          m.c[a+i]+=(c*shade-m.c[a+i])*s;
        }
      }
    }
  }
  function sight(L,j){
    const {xmin,ymin,nx,ny,step}=L;
    const {max,min,floor,sin,cos,PI}=Math;
    const cells=new Uint8Array(nx*ny),open=L.index===4||L.index===0;
    for(let i=-1;i<=1;i+=.5){
      const x=j.x-i*j.Y*j.radius,y=j.y+i*j.X*j.radius;
      for(let k=-138;k<=138;k++){
        const a=k*PI/276,c=cos(a),s=sin(a),vx=-(c*j.X-s*j.Y)*j.side,vy=-(c*j.Y+s*j.X)*j.side;
        let lo=-1e4,hi=1e4;
        // 从门上缘估计脚底遮挡，从门下缘估计岩顶遮挡。转弯时留一圈余量。
        for(let d=.02;d<141.;d+=.69){
          const u=x+d*vx,v=y+d*vy,ix=floor((u-xmin)/step),iy=floor((v-ymin)/step);
          if(ix<1||iy<1||ix>=nx-2||iy>=ny-2)break;
          const index=ix+iy*nx,e=L.edge(u,v);
          const dz=L.ground(u,v)-j.z,dw=L.roof(u,v)-j.z;
          let mask=d<17.584?7:4;
          if(e>=.05){
            const low=(dz-j.height)/d,high=dw/d;
            if(dz-j.height>=lo*d-.094)mask|=1;
            if(dw<=hi*d+.091)mask|=2;
            lo=max(lo,low);if(!open)hi=min(hi,high);
          }
          if((cells[index]&(mask<<3))!==(mask<<3)){
            cells[index]|=mask<<3;
            for(let h=-1;h<=1;h++)for(let l=-1;l<=1;l++)cells[index+h*nx+l]|=mask;
          }
          if(e<-1.023)break;
          if(lo>hi+.001)break;
        }
      }
    }
    return cells;
  }
  // 邻层没有上传完时也看得见门后真实的弯路、斜坡和天窗。保留可见的
  // 原始三角面，不生成整座下一层和它的动物、人物或寻路网格。
  function preview(B,L){
    const cells={};
    for(const door of L.doors){
      if(door.cable)continue;
      const run=53.57*door.side,slice={door,r:107.73,x:door.x-run*door.X,y:door.y-run*door.Y};
      const next=B.DEPTH_LAND.apron(door.link,slice),m=new B.g3.Mesh();
      slice.mask=sight(next,door);
      B.DEPTH_ART.surface(m,next,slice);
      if(next.index===1||next.index===3)B.DEPTH_WIND?.airwash?.(m,next,m.m.length,next.index===3);
      patina(B,next,m,m.m.length);
      B.DEPTH_ART.trail(m,next,slice);
      const mesh={};
      for(const k of ['p','n','c','m','w'])mesh[k]=new Float32Array(m[k]);
      const {index,start,eyes,marks,sheets}=next;
      cells[door.link]={mesh,light:{index,start,eyes,marks,sheets}};
    }
    return cells;
  }
  // 窗外岩面用正式场景的索引生成器，把坐标、法线、颜色、材质和摆动全部相同的角合并。
  // 透明水面保留完整的二次绘制顺序。穿过门槛前无需为这些共享顶点保留第二份原始数组。
  function pack(B,cells){
    for(const item of Object.values(cells)){
      const {mesh}=item;
      mesh.apron=true;
      const info=item.info=B.g3.staticIndex(mesh);
      info.cornerCount=mesh.m.length;
      if(info.packed)item.mesh=null;
      else delete mesh.apron;
    }
    return cells;
  }
  function assemble(B,index){
    const m=new B.g3.Mesh(),L=B.DEPTH_LAND.level(index);
    L.solids.length=0;
    B.DEPTH_ART.build(m,L);const terrain=m.m.length;
    const maker=B['DEPTH_'+L.id.toUpperCase()];
    maker?.build(m,L);
    B.DEPTH_CRAFT?.build(m,L);
    B.DEPTH_AIR?.build(m,L);
    if(index===6)B.DEPTH_LINKS?.wellLip?.(m);
    patina(B,L,m,terrain);
    const motion=L.id+'Data',data={[motion]:L[motion],solids:L.solids,wallRibs:L.wallRibs,marks:L.marks,airData:L.airData,craftData:L.craftData,workData:L.workData};
    const {elev,rim,track,roofH}=L.raw;
    data.grid={elev,rim,track,roofH,springs:L.sheets.map(w=>w.z)};
    return {m,data,aprons:pack(B,preview(B,L))};
  }
  function workerBuild(wanted){
    self.onmessage=({data:index})=>{
      const now=performance.now();
      try{
        const {m,data,aprons}=(index<0?{aprons:{}}:assemble(self.PP,index)),mesh={},buffers=[];
        // 只有第一次遇到这段旅程的相邻层才做。已驻留的段由两端共享，反向靠站不再建第二份。
        const transit=[];
        for(const k of wanted){
          const begin=performance.now(),part=new self.PP.g3.Mesh();
          self.PP.DEPTH_LINKS.build(part,k);
          const mesh={};
          for(const name of ['p','n','c','m','w']){
            mesh[name]=new Float32Array(part[name]);
            part[name].length=0;
          }
          const item=pack(self.PP,[{k,mesh}])[0];
          item.ms=performance.now()-begin;
          transit.push(item);
        }
        for(const {mesh:part,info} of [...Object.values(aprons),...transit]){
          if(part)for(const q of Object.values(part))buffers.push(q.buffer);
          if(info.packed)buffers.push(info.packed.vertices.buffer,info.packed.order.buffer);
          for(const a of [info.bounds,info.indices])if(a?.buffer)buffers.push(a.buffer);
        }
        if(index<0){
          self.postMessage({index,transit,ms:performance.now()-now},buffers);
          return;
        }
        if(data.wallRibs)for(const k of ['points','refs','offsets'])buffers.push(data.wallRibs[k].buffer);
        for(const k of ['p','n','c','m','w']){
          mesh[k]=new Float32Array(m[k]);buffers.push(mesh[k].buffer);
          m[k].length=0;
        }
        const info=self.PP.g3.staticIndex(mesh);
        if(info.packed)buffers.push(info.packed.vertices.buffer,info.packed.order.buffer);
        for(const a of [info.bounds,info.indices])if(a?.buffer)buffers.push(a.buffer);
        self.postMessage({index,mesh,data,aprons,transit,info,ms:performance.now()-now},buffers);
      }catch(e){self.postMessage({index,error:e.stack||String(e)});}
    };
  }
  function source(index,wanted=[]){
    const mod=index<0?'meadow':D.defs[index].id;
    // 回流岩阶与鸣风峡共用制景模块，仍按自己的地层编号、动效和回收周期装载。
    const maker=mod==='spill'?'depthWind':'depth'+mod[0].toUpperCase()+mod.slice(1);
    // 八段地形的上缘都借用风峡的逐面遮挡索引。漏载会让真实 Worker 上的镜头穿过岩架。
    const names=['isle3d','fort_city','botany','depthLand','depthRelief','depthLinks','depthAir','depthCraft',...(maker==='depthWind'?[]:['depthWind']),...(['canopy','meadow','fen'].includes(mod)?['depthUpland','depthBoughs']:[]),maker];
    if(index<0)names.length=6;
    return ["'use strict';const window=self,PP=self.PP={};",...names.filter(n=>P.geometryModules?.[n]).map(n=>'('+P.geometryModules[n].toString()+')();'),
      patina.toString(),sight.toString(),preview.toString(),pack.toString(),assemble.toString(),'('+workerBuild.toString()+')('+JSON.stringify(wanted)+');'].join('\n');
  }
  function create(){
    const cells=new Map(),links=new Map(),jobs=[];
    const debug={loads:[],transit:[],issues:[],max:0};
    let running,pier,gen=G.generation?.();
    // 未就绪的邻域才上传。邻区完整时，远景只留一份可转移的小网格，退出来源层一起回收。
    function apron(index,link){
      const item=cells.get(index)?.aprons?.[link];
      if(!item||!item.info.cornerCount)return;
      if(!item.gpu)item.gpu=G.stageUpload(item.mesh,item.info).step();
      return item.gpu;
    }
    function trim(index){
      for(const c of cells.values()){
        const p=c.aprons?.[index];
        if(p?.gpu){G.release(p.gpu);p.gpu=null;}
      }
    }
    function clearStaging(item){
      item.upload?.cancel();item.upload=null;
      for(const part of item.transit||[])part.upload?.cancel();
      item.transit=null;
    }
    function stepRide(part,ms){
      const {k,mesh,info}=part;
      if(links.has(k)){part.upload?.cancel();return true;}
      const start=performance.now();
      if(!part.upload)part.upload=G.stageUpload(mesh,info);
      const gpu=part.upload.step(ms),elapsed=performance.now()-start;
      part.peak=Math.max(part.peak||0,elapsed);
      part.steps=(part.steps||0)+1;
      if(!gpu)return false;
      links.set(k,gpu);
      part.upload=null;
      debug.transit.push({k,steps:part.steps,peak:part.peak,ms:part.ms,triangles:info.cornerCount/3});
      if(debug.transit.length>8)debug.transit.shift();
      return true;
    }
    function cancel(x){
      clearStaging(x);x.worker?.terminate();
      if(x.gpu)G.release(x.gpu);
      for(const b of Object.values(x.aprons||{}))if(b.gpu)G.release(b.gpu);
      x.aprons=null;
      // level() 留下地形用于地图和换层。岩唇索引、近景兽群与体型缓存仅在该层驻留。
      if(x.L){
        delete x.L.wallRibs;delete x.L.windLips;
        P.DEPTH_WILDLIFE?.release?.(x.L);
      }
      if(x===running)running=null;
    }
    function dropPier(){
      pier?.worker?.terminate();pier?.part?.upload?.cancel();pier=null;
    }
    // 从岛上旋梯望进去的井壁先于第一层近景可见。沿梯下行时只构建井壁，
    // 保留走开即停、原路折返可复用的缓冲期，不为地窖或庭院提前加载整层。
    function approach(start){
      if(gen!==G.generation?.())prepare([]);
      if(links.has(0)){if(pier)dropPier();return;}
      if(G.lost?.()||typeof Worker==='undefined'||pier?.failed)return;
      let url;
      const fail=e=>{
        dropPier();pier={failed:true};debug.issues.push(String(e));
      };
      try{
        if(pier?.part){
          if(stepRide(pier.part,1.213))dropPier();
          return;
        }
        if(!start||pier||running?.index===4)return;
        url=URL.createObjectURL(new Blob([source(-1,[0])],{type:'text/javascript'}));
        const worker=new Worker(url,{name:'Desktopia west well'});
        const request=pier={worker};
        worker.onerror=e=>{
          e.preventDefault();
          if(pier===request)fail(e.message||'井道线程中断');
        };
        worker.onmessage=e=>{
          if(pier!==request)return;
          worker.terminate();request.worker=null;
          if(e.data.error||!e.data.transit?.[0]){fail(e.data.error||'井道网格为空');return;}
          request.part=e.data.transit[0];
        };
        worker.postMessage(-1);
      }catch(e){fail(e);}
      finally{if(url)URL.revokeObjectURL(url);}
    }
    function dispose(keepWell=false){
      P.DEPTH_LEAVES?.clear?.();
      dropPier();
      for(const x of cells.values())cancel(x);
      for(const [k,gpu] of links)if(k!==0||!keepWell||gen!==G.generation?.()){
        G.release(gpu);links.delete(k);
      }
      jobs.length=0;cells.clear();
    }
    function begin(){
      if(running)return;
      const item=jobs.shift();
      if(!item)return;
      if(cells.get(item.index)!==item)return begin();
      running=item;
      const index=item.index;
      function fail(e){
        item.worker?.terminate();item.worker=null;
        if(cells.get(index)!==item||running!==item)return;
        clearStaging(item);
        item.state='error';item.reason=String(e?.stack||e);
        debug.issues.push(item.reason);running=null;begin();
      }
      function fallback(err){
        item.worker?.terminate();item.worker=null;
        if(cells.get(index)!==item||running!==item||item.state!=='queue')return;
        if(err)debug.issues.push(String(err));
        try{
          const t=performance.now();
          item.L=D.level(index);
          const {m,aprons}=assemble(P,index);
          item.aprons=aprons;
          item.gpu=G.upload(m);item.state='ok';trim(index);
          debug.loads.push({index,sync:true,ms:performance.now()-t});
        }catch(e){fail(e);return;}
        running=null;begin();
      }
      item.fail=fail;
      if(typeof Worker==='undefined')return fallback();
      let url;
      try{
        const wanted=[];
        if(P.DEPTH_LINKS?.build)D.runs.forEach(({a,b},k)=>{if((index===a||index===b)&&!links.has(k))wanted.push(k);});
        // 只让首次真正下行的地层线程准备叶图，地面、旋梯与井筒预览均不触发。
        const stamp=gen,foliage=P.DEPTH_LEAVES?.source?.(stamp)||'';
        url=URL.createObjectURL(new Blob([source(index,wanted),foliage],{type:'text/javascript'}));
        const worker=item.worker=new Worker(url,{name:'Desktopia '+D.defs[index].id});
        worker.onerror=e=>{e.preventDefault();fallback(e.message||'地形线程中断')};
        worker.onmessage=e=>{
          if(cells.get(index)!==item||running!==item||item.worker!==worker)return;
          try{
          if(e.data.sprig){
            if(P.DEPTH_LEAVES?.feed(stamp,e.data.sprig))debug.leafMs=e.data.ms;
            return;
          }
          const {error,ms,mesh,data,aprons,info}=e.data;
          if(error)return fallback(error);
          worker.terminate();item.worker=null;
          item.L=D.level(index,data.grid);item.aprons=aprons;
          delete data.grid;Object.assign(item.L,data);
          item.transit=e.data.transit||[];
          item.upload=G.stageUpload(mesh,info);item.state='upload';
          debug.loads.push({index,ms,triangles:mesh.p.length/9});
          if(debug.loads.length>36)debug.loads.shift();
          }catch(err){fallback(err);}
        };
        worker.postMessage(index);
      }catch(e){fallback(e)}
      finally{if(url)URL.revokeObjectURL(url);}
    }
    function prepare(list){
      if(gen!==G.generation?.()){dispose();gen=G.generation?.();}
      if(G.lost?.())return;
      if(list.length)G.warmDepth?.(list[0]);
      const keep=new Set(list);
      for(const [i,item] of cells)if(!keep.has(i)){cancel(item);cells.delete(i);}
      for(const index of list){
        if(index<0||cells.has(index)||!D.defs[index])continue;
        const x={index,state:'queue'};
        cells.set(index,x);jobs.push(x);
      }
      debug.max=Math.max(debug.max,cells.size);
      if(running?.upload){
        let gpu;
        try{
          if(running.transit.length){
            const part=running.transit[0];
            if(stepRide(part,1.213))running.transit.shift();
            return;
          }
          gpu=running.upload.step(1.213);
        }
        catch(e){running.fail(e);return;}
        if(gpu){
          running.upload=null;running.gpu=gpu;running.state='ok';trim(running.index);running=null;
        }
      }
      begin();
    }
    // 仅在玩家再次选中同一座石门或载具时替换失败的预读。连按与挂起中的工作沿用原线程。
    function retry(index){
      const item=cells.get(index);
      if(item?.state!=='error'||G.lost?.())return false;
      cancel(item);
      const fresh={index,state:'queue'};
      cells.set(index,fresh);jobs.unshift(fresh);begin();
      return true;
    }
    function link(i){
      if(gen!==G.generation?.())prepare([]);
      if(!links.has(i)){
        if(i===0&&pier){
          const part=pier.part;
          if(part&&stepRide(part)){dropPier();return links.get(i);}
          dropPier();
        }
        const pending=running?.transit?.find(x=>x.k===i);
        if(pending&&stepRide(pending))return links.get(i);
        // 地表首次靠近篾篮、关闭线程或故障回退时仍可按需直接造出真实入口。
        const m=new G.Mesh();
        P.DEPTH_LINKS.build(m,i);
        links.set(i,G.upload(m));
      }
      return links.get(i);
    }
    return {cells,apron,link,approach,prepare,retry,dispose,debug,failed:i=>cells.get(i)?.state==='error',ready:i=>i<0||!!cells.get(i)?.gpu};
  }
  P.DEPTH_CACHE={create,preview,pack,assemble,source};
})();
