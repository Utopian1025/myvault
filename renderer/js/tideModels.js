// 站屋和车体的细部在一条短命工作线程里生成。界面线程先用同一位置的外廓，
// 然后分批交给显卡。只收建模参数，不把玩家存档、地形、图片或 renderer 整体复制过去。
(function(){
  'use strict';
  const P=window.PP,G=P.g3;
  function geometry(){
    const P=self.PP;
    self.onmessage=({data})=>{
      const {key,part,id,season,snow,lod=0}=data;
      try{
        const st=P.TIDEWAY.stop(id);
        const o={side:st?.side,height:st?.height,season,snow,lod};
        const m=part==='rail'?P.TIDE_RAILS.mesh(P.TIDE_RAILS.sections[data.index],lod):
          part==='mark'?P.TIDEMARKS.mesh(data.kind,data.side,lod):
          part==='body'?P.TIDE_CAR.body(o):part==='truck'?P.TIDE_CAR.trucks(o):
          part==='station'?P.TIDESTOP.mesh(id,o):part==='bridge'?P.TIDE_BRIDGE.make(st,o):
          P.TIDESTOP.cage(id,{...o,z:st.height,topOpen:1,bottomOpen:0});
        const mesh={rigid:true},buffers=[];
        for(const name of ['p','n','c','m','w']){
          const a=new Float32Array(m[name]);
          mesh[name]=a;buffers.push(a.buffer);
        }
        const info=P.g3.staticIndex(mesh);
        for(const a of [info.indices,info.bounds])if(a)buffers.push(a.buffer);
        if(info.packed)buffers.push(info.packed.vertices.buffer,info.packed.order.buffer);
        self.postMessage({key,info,mesh},buffers);
      }catch(e){self.postMessage({key,error:e.stack||String(e)});}
    };
  }
  function source(){
    const code=['isle3d','airways','tideway','tideBridge','tideStop','tideCar','tideMarks','tideRails'].map(k=>{
      const fn=P.geometryModules?.[k];
      if(!fn)throw Error('海上铁路缺少后台造型模块 '+k);
      return '('+fn.toString()+')();';
    });
    return ["'use strict'; const window=self,PP=self.PP={};",...code,'('+geometry.toString()+')();'].join('\n');
  }
  function make(){
    let worker=null,link=null,clock=0,timer=0,disabled=false,upload=null;
    const tasks=new Map();
    const stats={sent:0,received:0,slices:0,slow:0,errors:0};
    function close(){
      if(worker){worker.onmessage=worker.onmessageerror=worker.onerror=null;worker.terminate();worker=null;}
      if(link){URL.revokeObjectURL(link);link=null;}
      clearTimeout(timer);clearTimeout(clock);
      if(upload){upload.cancel();upload=null;}
    }
    function reset(){close();tasks.clear();}
    function fail(error){
      if(!disabled)console.warn('铁路模型改用本地构建',error);
      stats.errors++;disabled=true;
      const abandoned=[...tasks.values()];
      reset();for(const {done} of abandoned)done(null);
    }
    function next(){
      const job=tasks.values().next().value;
      if(!job){
        clock=setTimeout(close,3400);
        return;
      }
      stats.sent++;
      worker.postMessage(job.description);
      timer=setTimeout(()=>fail('铁路模型准备超时'),25500);
    }
    function receive({data}){
      const job=tasks.get(data.key);
      if(!job||data.error)return fail(data.error||'铁路部件不匹配');
      const {key}=data;
      const run=()=>{
        if(tasks.get(key)!==job)return;
        if(G.generation()!==job.gen||G.lost()){reset();return;}
        try{
          const t=performance.now();
          if(!upload)upload=G.stageUpload(data.mesh,data.info);
          const gpu=upload.step(2.1);
          stats.slices++;stats.slow=Math.max(stats.slow,performance.now()-t);
          if(!gpu){setTimeout(run,7);return;}
          clearTimeout(timer);upload=null;stats.received++;
          tasks.delete(key);job.done(gpu);next();
        }catch(e){fail(e);}
      };
      run();
    }
    function send(description,done){
      if(disabled||!window.Worker||!window.URL?.createObjectURL||!G.stageUpload)return false;
      try{
        clearTimeout(clock);
        if(!worker){
          link=URL.createObjectURL(new Blob([source()],{type:'text/javascript'}));
          worker=new Worker(link,{name:'Desktopia tideway'});
          worker.onerror=e=>{e.preventDefault();fail(e.message);};
          worker.onmessageerror=()=>fail('铁路部件传输失败');
          worker.onmessage=receive;
        }
        tasks.set(description.key,{description,done,gen:G.generation()});
        if(tasks.size===1)next();
        return true;
      }catch(e){fail(e);return false;}
    }
    return {send,reset,stats};
  }
  P.TIDE_MODELS={make,source};
})();
