(function gateBuilder(){
  'use strict';
  const PP=window.PP;
  // 用主程序已载入的固定几何模块创建离线工作线程。file: 下无须 importScripts，
  // 不给页面放开 eval，也不向 worker 发送存档、游戏对象或可执行的用户输入。
  const base=['isle3d','limewash','isleRoots','atelier'];
  const gates=['gateCrown3d','dest3d'];
  // 城堡只需要共用门框。编译大岛和池区工作线程时不加载整套外岛工坊、野外与城镇建模器。
  const castle=base.concat(gates,'coffee3d','furn','isle_models','fort_city','botany','ravine','ravineSill','ravineGrove','highFrame','dewHouse','pierPump','fort','souvenir');
  const islands=base.concat('coffeeGarden3d','country3d','cottages','wildlands3d','headwaters','benthos','vellora','metroTerrain','coveHouses','tideGardens','craftyards','metro3d','brook3d','fieldwork','fieldwork3d',gates);
  // 只为回程带上构图需要的家具坐标、釉色、盆栽和季节状态。既不克隆整个存档也不访问界面。
  const fishShapes=()=>PP.FISHDEX.FISH.map(({id,look,size,waters,rare})=>({id,look,size,waters,rare}));
  function houseInput(o,e) {
    const dyes={},models=[],known=new Set(),plants={};
    const furn=(o.furn||[]).map(({f,room,u,v,r,lv,tone})=>{
      const d=PP.FURN.D[f];
      if(d?.souvenir){
        const place=d.souvenir,{finish,glaze,off}=e.keepsakes?.[place]||{};
        dyes[place]={finish,glaze,off:!!off};known.add('castle_'+place);
      }
      return {f,room,u,v,r,lv,tone};
    });
    if(PP.ATELIER?.has('castleThermoscope'))known.add('castleThermoscope');
    if(known.size)for(const asset of PP.ATELIER.collect('castle')){
      if(known.has(asset.name))models.push(asset);
    }
    for(const it of o.pots||[])if(it&&PP.LIFE?.PL[it.id])plants[it.id]=PP.LIFE.PL[it.id];
    const {season,snow,eco,deco,tripping,finishes,skip,pinkBed,pots,livePots,thermostat}=o;
    const atlas=furn.some(it=>it.f==='globe')?PP.FURN.globeAtlas():null;
    const input=PP.FORT.waterStock?.(o);
    const pond=input&&{input,fish:fishShapes()};
    const footing=!!PP.HOME_PETS?.hasCompanion?.();
    return {models,home:{dyes,plants,atlas,pond,footing,opts:{season,snow,eco,deco,tripping,finishes,furn,skip,pinkBed,pots,livePots,thermostat,cut:null,focus:null}}};
  }
  function restoreHouse(meta) {
    const C=PP.CITY;
    C.FLAT=meta.FLAT;C.BUSY=meta.BUSY;
  }
  // 留下静态的栖息地和游动余量。只传物种外形和种群，具体位置和动作按主视图时间更新。
  function planPond(grid,input,dx,dz){
    const {u0,v0,z0,nx,ny,nz,g}=grid;
    const collision={version:grid,cell:dx,height:dz,solid(u,v,z){
      const i=Math.floor((u-u0)/dx),j=Math.floor((v-v0)/dx),k=Math.floor((z-z0)/dz);
      return i<0||j<0||k<0||i>=nx||j>=ny||k>=nz||g[(k*ny+j)*nx+i]===1;
    }};
    return PP.FORT.solveHabitats(collision,input);
  }
  // 仅在生成大块静态岛体的线程里使用。建筑、石壁、树丛在同一网格依次追加，
  // 不让五个大 JS 数组扩容时同时保留新旧副本。保留双精度直到完成碰撞栅格。
  function houseMesh(initial=3145728){
    const target=new PP.g3.Mesh();
    class Channel extends Float64Array{
      static get [Symbol.species](){return Float64Array;}
      constructor(key,size){
        super(size);
        this.key=key;this.used=0;this.room=size;
      }
      get length(){return this.used;}
      // 门洞要删去被挖空的三角面。五路都必须收短，水晶球的分层下标也以此为准。
      set length(n){
        if(n<0||n>this.used||!Number.isInteger(n))throw new RangeError('岛体裁剪越界');
        this.used=n;
      }
      push(a,b,c){
        const i=this.used,n=i+arguments.length;
        if(n>this.room){
          const next=new Channel(this.key,Math.max(n,this.room*2));
          next.set(this);next.used=i;
          target[this.key]=next;
          return next.push(...arguments);
        }
        if(n===i+3){this[i]=a;this[i+1]=b;this[i+2]=c;}
        else if(n===i+1)this[i]=a;
        else for(let j=0;j<arguments.length;j++)this[i+j]=arguments[j];
        return this.used=n;
      }
      slice(i,j){return this.subarray(0,this.used).slice(i,j);}
    }
    for(const k of ['p','n','c','m','w'])target[k]=new Channel(k,(k==='w'||k==='m'?1:3)*initial);
    return target;
  }
  function workerMain(){
    self.onmessage=event=>{
      const {id,season,snow}=event.data;
      try{
        if(event.data.pondOnly){
          const {grid,fish,input}=event.data;
          PP.FISHDEX={FISH:fish,BY:Object.fromEntries(fish.map(f=>[f.id,f]))};
          self.postMessage({aquatic:planPond(grid,input,VX,VZ)});
          return;
        }
        for(const asset of event.data.models||[])PP.ATELIER.register(asset);
        const t0=performance.now();
        let mesh,castle;
        if(id===null&&event.data.home){
          const {opts,atlas,plants,dyes}=event.data.home;
          PP.econ={E:()=>({keepsakes:dyes})};PP.LIFE={PL:plants};
          PP.FURN.setScale(PP.FORT.FS);PP.FURN.globeAtlas(atlas);
          mesh=PP.FORT.build(opts,houseMesh());
          for(const k of ['p','n','c','m','w'])mesh[k]=mesh[k].subarray(0,mesh[k].length);
          const {FLAT,BUSY}=PP.CITY;
          castle={FLAT,BUSY};
        }else{
          if(!PP.DEST.LIST.includes(id))throw new Error('未登记的目的地');
          mesh=PP.DEST.build(id,{season,snow});
        }
        const t1=performance.now();
        // 几何栅格化使用原始精度计算。传给图形接口的属性再压为单精度。
        const state=voxStart(mesh,id);
        fillVox(state,null);
        const {m:unused,...grid}=state.V;
        if(castle&&event.data.home.pond){
          const {fish,input}=event.data.home.pond;
          PP.FISHDEX={FISH:fish,BY:Object.fromEntries(fish.map(f=>[f.id,f]))};
          castle.aquatic=planPond(grid,input,VX,VZ);
        }
        const data={},buffers=[grid.g.buffer];
        for(const k of ['p','n','c','m','w']){
          data[k]=new Float32Array(mesh[k]);
          if(castle)mesh[k]=null;
          buffers.push(data[k].buffer);
        }
        if(mesh.globeLayers)data.globeLayers=mesh.globeLayers;
        if(mesh.rockSpans){
          data.rockSpans=mesh.rockSpans;
          buffers.push(data.rockSpans.buffer);
        }
        // 有同行伙伴才需要。模型已转成渲染精度，在同一次传输中交回索引，首帧就能落脚。
        // p/m 引用与网格共用一对缓冲，额外的只有格子目录和各格的三角编号。
        if(castle&&event.data.home.footing&&typeof floorIndex==='function'){
          const start=performance.now();
          const d=data.courtDeck=floorIndex(data,Infinity,PP.g3.MAT,PP.FORT.Z);
          castle.footingMs=performance.now()-start;
          buffers.push(d.bins.buffer);
          for(const slot of d.refs)buffers.push(slot.buffer);
        }else if(castle)data.courtHint=true;
        const info=PP.g3.staticIndex(data);
        if(data.courtHint?.scope)buffers.push(data.courtHint.scope.buffer);
        for(const a of [info.bounds,info.indices])if(a)buffers.push(a.buffer);
        if(info.packed)buffers.push(info.packed.vertices.buffer,info.packed.order.buffer);
        self.postMessage({id,mesh:data,grid,info,castle,trees:castle?[]:PP.DEST.trees(id),air:castle?null:PP.DEST.airspace?.(id),
          strand:castle?null:PP.DEST.strand?.(id),
          modelMs:t1-t0,collisionMs:performance.now()-t1},buffers);
      }catch(e){self.postMessage({id,error:e.stack||String(e)});}
    };
  }
  const cached=[];
  function script({voxStart,fillVox,VX,VZ,MAT_SKIP},home=false){
    const k=home?1:0;
    if(cached[k])return cached[k];
    const all=home?castle.slice():islands;
    if(home&&PP.geometryModules?.aqua3d)all.push('aqua3d');
    const code=all.filter(id=>!['atelier','headwaters','benthos','vellora','metroTerrain','coveHouses','tideGardens','craftyards','metro3d','brook3d','fieldwork','fieldwork3d'].includes(id)||PP.geometryModules?.[id]).map(id=>{
      const builder=PP.geometryModules?.[id];
      if(typeof builder!=='function')throw new Error('缺少场景构建模块 '+id);
      return '('+builder.toString()+')();';
    });
    const source=cached[k]=["'use strict'; const window = self, PP = self.PP = {};",...code,
      'const VX='+VX+',VZ='+VZ+',MAT_SKIP=new Set('+JSON.stringify([...MAT_SKIP])+');',
      home&&PP.HOME_PETS?.floorIndex?PP.HOME_PETS.floorIndex.toString():'',
      voxStart.toString(),fillVox.toString(),planPond.toString(),home?houseMesh.toString():'','('+workerMain.toString()+')();'].join('\n');
    return source;
  }
  // 从城堡开始玩时并没有去程工作线程。单独复制池区的静态切片，绝不能转移玩家脚下的原碰撞数组。
  function pondSlice(V,dx,dz){
    const lim=(a,d,n,u,v)=>[Math.max(0,Math.floor((u-a)/d)),Math.min(n,Math.ceil((v-a)/d))];
    const S=PP.CITY.SPRING;
    const [x,r]=lim(V.u0,dx,V.nx,S.u-S.ru-1,S.u+S.ru+1),[y,b]=lim(V.v0,dx,V.ny,S.v-S.rv-1,S.v+S.rv+1);
    const [z,t]=lim(V.z0,dz,V.nz,PP.CITY.FLOOR-3,3.5),nx=r-x,ny=b-y,nz=t-z;
    if(nx<1||ny<1||nz<1)return null;
    const g=new Uint8Array(nx*ny*nz);
    if(nx===V.nx&&ny===V.ny)g.set(V.g.subarray(z*nx*ny,t*nx*ny));
    else for(let k=z,off=0;k<t;k++)for(let j=y;j<b;j++,off+=nx){
      const src=(k*V.ny+j)*V.nx+x;
      g.set(V.g.subarray(src,src+nx),off);
    }
    return {nx,ny,nz,u0:V.u0+x*dx,v0:V.v0+y*dx,z0:V.z0+z*dz,g};
  }
  const inProgress=new WeakMap(),pondModels=new WeakMap();
  const preparing=v=>inProgress.has(v);
  let pondBlocked=false;
  // 昼夜交替、捕捞或季节更换会改变名录，即使玩家仍在同一个池边。
  // 仅沿用这张碰撞网格的造池工具。网格淘汰时，两张弱表一起释放。
  function refreshPond(V,input){
    const model=pondModels.get(V);
    if(!model||!input)return false;
    if(!inProgress.has(V))primePond(V,null,model,input);
    return inProgress.has(V);
  }
  function primePond(V,o,model,refresh=null){
    if(V&&!V.dest&&model)pondModels.set(V,model);
    if(!V||V.dest||pondBlocked||!window.Worker||!window.Blob||!window.URL?.createObjectURL||
      !PP.geometryModules?.aqua3d||!PP.FORT||!PP.CITY||!PP.CITY.SPRING||
      (!refresh&&PP.FORT.hasHabitats?.(V))||inProgress.has(V))return;
    const input=refresh||PP.FORT.waterStock(o);
    if(!input)return;
    let thread,url,timer;
    const close=()=>{
      if(thread){thread.onerror=thread.onmessage=thread.onmessageerror=null;thread.terminate();thread=null;}
      if(timer)clearTimeout(timer);
      if(url)URL.revokeObjectURL(url);
      inProgress.delete(V);
    };
    const fallback=e=>{
      close();pondBlocked=true;
      console.warn('池区改为本地生成',e?.message||e);
    };
    try{
      url=URL.createObjectURL(new Blob([script(model,true)],{type:'text/javascript'}));
      thread=new Worker(url,{name:'Desktopia pond'});
      inProgress.set(V,true);
      thread.onmessage=({data})=>{
        if(!data?.aquatic)return fallback(data?.error||'栖息地没有生成');
        close();
        if(refresh||!PP.FORT.hasHabitats(V))PP.FORT.retainHabitats(V,data.aquatic);
      };
      thread.onerror=e=>{e.preventDefault();fallback(e);};
      thread.onmessageerror=fallback;
      const fish=fishShapes();
      const grid=pondSlice(V,model.VX,model.VZ);
      if(!grid)return close();
      thread.postMessage({pondOnly:true,grid,fish,input},[grid.g.buffer]);
      timer=setTimeout(()=>fallback('池区准备超时'),15000);
    }catch(e){fallback(e);}
  }
  const unavailable=[false,false];
  function start(options,model,done,fail){
    const home=options.id===null,k=home?1:0;
    if(unavailable[k]||!window.Worker||!window.Blob||!window.URL?.createObjectURL)return null;
    let thread,url,timer;
    const close=()=>{
      if(thread){
        thread.onmessage=thread.onerror=thread.onmessageerror=null;
        thread.terminate();thread=null;
      }
      if(url){URL.revokeObjectURL(url);url=null;}
      if(timer)clearTimeout(timer);
    };
    const fallback=error=>{close();fail(error);};
    try{
      url=URL.createObjectURL(new Blob([script(model,home)],{type:'text/javascript'}));
      thread=new Worker(url,{name:home?'Desktopia castle':'Desktopia landscape'});
      thread.onerror=e=>{e.preventDefault();unavailable[k]=true;fallback(new Error(e.message||'后台建模不可用'));};
      thread.onmessageerror=()=>fallback(new Error('目的地数据传输中断'));
      thread.onmessage=({data})=>{
        close();
        if(!data||data.error||data.id!==options.id)return fail(new Error(data?.error||'目的地不匹配'));
        done(data);
      };
      const payload=home?houseInput(options.house,options.colors):{models:PP.ATELIER?.collect(options.id)};
      thread.postMessage({id:options.id,season:options.season,snow:!!options.snow,...payload});
      timer=setTimeout(()=>fallback(new Error('建模超时，改为本地生成')),30000);
      return close;
    }catch(e){close();unavailable[k]=true;console.warn('使用兼容方式准备场景',e);return null;}
  }
  PP.GATE_BUILDER={start,script,houseInput,restoreHouse,planPond,primePond,refreshPond,preparing,pondSlice};
})();
