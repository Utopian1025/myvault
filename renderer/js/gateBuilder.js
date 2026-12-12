(function gateBuilder(){
  'use strict';
  const PP=window.PP;
  // 用主程序已载入的固定几何模块创建离线工作线程。file: 下无须 importScripts，
  // 不给页面放开 eval，也不向 worker 发送存档、游戏对象或可执行的用户输入。
  const names=['isle3d','atelier','coffeeGarden3d','country3d','cottages','wildlands3d','metro3d','brook3d','dest3d'];
  function workerMain(){
    self.onmessage=event=>{
      const {id,season,snow}=event.data;
      try{
        for(const asset of event.data.models||[])PP.ATELIER.register(asset);
        const t0=performance.now();
        if(!PP.DEST.LIST.includes(id))throw new Error('未登记的目的地');
        const mesh=PP.DEST.build(id,{season,snow}),t1=performance.now();
        // 几何栅格化使用原始精度计算。传给图形接口的属性再压为单精度。
        const state=voxStart(mesh,id);
        fillVox(state,null);
        const {m:unused,...grid}=state.V;
        const data={},buffers=[grid.g.buffer];
        for(const k of ['p','n','c','m','w']){
          data[k]=new Float32Array(mesh[k]);
          buffers.push(data[k].buffer);
        }
        self.postMessage({id,mesh:data,grid,trees:PP.DEST.trees(id),
          modelMs:t1-t0,collisionMs:performance.now()-t1},buffers);
      }catch(e){self.postMessage({id,error:e.stack||String(e)});}
    };
  }
  let source='';
  function script({voxStart,fillVox,VX,VZ,MAT_SKIP}){
    if(source)return source;
    const code=names.filter(id=>!['atelier','metro3d','brook3d'].includes(id)||PP.geometryModules?.[id]).map(id=>{
      const builder=PP.geometryModules?.[id];
      if(typeof builder!=='function')throw new Error('缺少场景构建模块 '+id);
      return '('+builder.toString()+')();';
    });
    source=["'use strict'; const window = self, PP = self.PP = {};",...code,
      'const VX='+VX+',VZ='+VZ+',MAT_SKIP=new Set('+JSON.stringify([...MAT_SKIP])+');',
      voxStart.toString(),fillVox.toString(),'('+workerMain.toString()+')();'].join('\n');
    return source;
  }
  let unavailable=false;
  function start(options,model,done,fail){
    if(unavailable||!window.Worker||!window.Blob||!window.URL?.createObjectURL)return null;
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
      url=URL.createObjectURL(new Blob([script(model)],{type:'text/javascript'}));
      thread=new Worker(url,{name:'Desktopia landscape'});
      thread.onerror=e=>{e.preventDefault();unavailable=true;fallback(new Error(e.message||'后台建模不可用'));};
      thread.onmessageerror=()=>fallback(new Error('目的地数据传输中断'));
      thread.onmessage=({data})=>{
        close();
        if(!data||data.error||data.id!==options.id)return fail(new Error(data?.error||'目的地不匹配'));
        done(data);
      };
      thread.postMessage({id:options.id,season:options.season,snow:!!options.snow,models:PP.ATELIER?.collect(options.id)});
      timer=setTimeout(()=>fallback(new Error('建模超时，改为本地生成')),30000);
      return close;
    }catch(e){close();unavailable=true;console.warn('使用兼容方式准备场景',e);return null;}
  }
  PP.GATE_BUILDER={start,script};
})();
