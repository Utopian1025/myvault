(function gateBuilder(){
  'use strict';
  const PP=window.PP;
  // 用主程序已载入的固定几何模块创建离线工作线程。file: 下无须 importScripts，
  // 不给页面放开 eval，也不向 worker 发送存档、游戏对象或可执行的用户输入。
  const names=['isle3d','atelier','coffeeGarden3d','country3d','cottages','wildlands3d','metro3d','brook3d','dest3d'];
  // 只为回程带上构图需要的家具坐标、釉色、盆栽和季节状态。既不克隆整个存档也不访问界面。
  function houseInput(o,e) {
    const dyes={},models=[],known=new Set(),plants={};
    const furn=(o.furn||[]).map(({f,room,u,v,r,lv,tone})=>{
      const d=PP.FURN.D[f];
      if(d?.souvenir){
        const place=d.souvenir,{finish,glaze,off}=e.keepsakes?.[place]||{};
        dyes[place]={finish,glaze,off:!!off};known.add('castle_'+place);
      }
      if(d?.exhibit)known.add('city_'+d.exhibit);
      return {f,room,u,v,r,lv,tone};
    });
    if(known.size)for(const scene of ['city','castle'])for(const asset of PP.ATELIER.collect(scene)){
      if(known.has(asset.name))models.push(asset);
    }
    for(const it of o.pots||[])if(it&&PP.LIFE?.PL[it.id])plants[it.id]=PP.LIFE.PL[it.id];
    const {season,snow,eco,deco,tripping,finishes,skip,pinkBed,pots}=o;
    const atlas=furn.some(it=>it.f==='globe')?PP.FURN.globeAtlas():null;
    const input=PP.FORT.waterStock?.(o);
    const pond=input&&{input,fish:PP.FISHDEX.FISH.map(({id,look,size,waters,rare})=>({id,look,size,waters,rare}))};
    return {models,home:{dyes,plants,atlas,pond,opts:{season,snow,eco,deco,tripping,finishes,furn,skip,pinkBed,pots,cut:null,focus:null}}};
  }
  function restoreHouse(meta) {
    const C=PP.CITY;
    for(const k of ['HOMES','HOUSES','HABITATS','lights']){
      C[k].length=0;C[k].push(...meta[k]);
    }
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
  function workerMain(){
    self.onmessage=event=>{
      const {id,season,snow}=event.data;
      try{
        for(const asset of event.data.models||[])PP.ATELIER.register(asset);
        const t0=performance.now();
        let mesh,castle;
        if(id===null&&event.data.home){
          const {opts,atlas,plants,dyes}=event.data.home;
          PP.econ={E:()=>({keepsakes:dyes})};PP.LIFE={PL:plants};
          PP.FURN.setScale(PP.FORT.FS);PP.FURN.globeAtlas(atlas);
          mesh=PP.FORT.build(opts);
          const {HOMES,HOUSES,HABITATS,lights,FLAT,BUSY}=PP.CITY;
          castle={HOMES,HOUSES,HABITATS,lights,FLAT,BUSY};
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
          buffers.push(data[k].buffer);
        }
        const info=PP.g3.staticIndex(data);
        for(const a of [info.bounds,info.indices])if(a)buffers.push(a.buffer);
        self.postMessage({id,mesh:data,grid,info,castle,trees:castle?[]:PP.DEST.trees(id),
          modelMs:t1-t0,collisionMs:performance.now()-t1},buffers);
      }catch(e){self.postMessage({id,error:e.stack||String(e)});}
    };
  }
  const cached=[];
  function script({voxStart,fillVox,VX,VZ,MAT_SKIP},home=false){
    const k=home?1:0;
    if(cached[k])return cached[k];
    const all=home?names.concat('coffee3d','furn','isle_models','fort_city','fort','souvenir','exhibit'):names;
    if(home&&PP.geometryModules?.aqua3d)all.push('aqua3d');
    const code=all.filter(id=>!['atelier','metro3d','brook3d'].includes(id)||PP.geometryModules?.[id]).map(id=>{
      const builder=PP.geometryModules?.[id];
      if(typeof builder!=='function')throw new Error('缺少场景构建模块 '+id);
      return '('+builder.toString()+')();';
    });
    const source=cached[k]=["'use strict'; const window = self, PP = self.PP = {};",...code,
      'const VX='+VX+',VZ='+VZ+',MAT_SKIP=new Set('+JSON.stringify([...MAT_SKIP])+');',
      voxStart.toString(),fillVox.toString(),planPond.toString(),'('+workerMain.toString()+')();'].join('\n');
    return source;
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
  PP.GATE_BUILDER={start,script,houseInput,restoreHouse,planPond};
})();
