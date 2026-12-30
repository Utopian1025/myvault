// node scripts/test-coast-ink.cjs OUT [--ink-preview]
// 隔离页实测默认 2D 与 CPU 后端。单独保存预乘和透明度误差，不把时长当作画面一致性的证据。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=process.argv[2];
fs.mkdirSync(dir,{recursive:true});
runPlaytest(async page=>{
  const source=['swardInk','crownInk'].map(k=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+k+'.js'),'utf8')).join('\n');
  const data=await page.evaluate(async ({preview,source})=>{
    const P=window.PP;
    const c=document.createElement('canvas'),gl=c.getContext('webgl2');
    const ext=gl?.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl?.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(!gpu||/swiftshader|software|llvmpipe|warp/i.test(gpu)||!P.SWARD_INK||!P.CROWN_INK)throw Error('硬件环境、树冠或草皮不可用');
    const time=()=>performance.now(),sizes=[],pixel=256*256,total=24*pixel,proto=HTMLCanvasElement.prototype;
    // 只改首次申请的读取后端，绘制命令、图集排列、色彩空间、随机数和 getImageData 范围不动。
    function measuredPixels(c){
      const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      for(let i=0;i<data.length;i+=4){
        const a=data[i+3]/255;
        data[i]*=a;data[i+1]*=a;data[i+2]*=a;
      }
      return data;
    }
    function sample(read){
      const orig=proto.getContext,begin=time();
      let a,canvas,x;
      try{
        proto.getContext=function(type,opt,...rest){
          return orig.call(this,type,type==='2d'?{...opt,willReadFrequently:read}:opt,...rest);
        };
        canvas=P.CROWN_INK.paint(256,true,true);
        x=canvas.getContext('2d');
        if(x.getContextAttributes&&x.getContextAttributes().willReadFrequently!==read)throw Error('未切换到目标后端');
        a=time();
      }finally{proto.getContext=orig;}
      const pixels=x.getImageData(0,0,256,24*256).data,readback=time();
      for(let i=0;i<pixels.length;i+=4){
        const alpha=pixels[i+3]/255;
        pixels[i]*=alpha;pixels[i+1]*=alpha;pixels[i+2]*=alpha;
      }
      if(pixels.length!==total*4)throw Error('图集缺片');
      sizes.push({read,paint:a-begin,readback:readback-a,premultiply:time()-readback,total:time()-begin});
      canvas.width=canvas.height=1;
      return pixels;
    }
    function diff(a,b){
      const rows=[],cuts=[1,32,64,96,128,160,192,224];
      let identical=0,alpha=0,all=0,worst=0;
      for(let i=0;i<a.length;i+=pixel*4){
        const side={layer:i/(pixel*4),ink:0,alpha:0,peak:0,changes:cuts.map(()=>0)};
        for(let j=i;j<i+pixel*4;j+=4){
          const x=a[j+3],y=b[j+3],d=Math.abs(x-y);
          if(x||y)side.ink++;
          side.alpha+=d;
          side.peak=Math.max(side.peak,d);
          if(x!==y)for(let t=0;t<cuts.length;t++)if((x>=cuts[t])!==(y>=cuts[t]))side.changes[t]++;
          const e=d+Math.abs(a[j]-b[j])+Math.abs(a[j+1]-b[j+1])+Math.abs(a[j+2]-b[j+2]);
          if(!e)identical++;
          all+=e;
        }
        worst=Math.max(worst,side.peak);alpha+=side.alpha;
        side.alpha/=pixel;rows.push(side);
      }
      return {total:a.length/4,identical,mean:all/a.length,worst,alpha:alpha*4/a.length,cuts,rows};
    }
    const native=sample(false),cpu=sample(true),cross=diff(native,cpu);
    const repeat=diff(native,sample(false)),software=diff(cpu,sample(true));
    // 程序入口和真正同源 worker 使用相同 2D 参数。单独比较图集字节，不将像素差异掩盖在缩小图里。
    const script=`self.window=self;self.document={createElement:()=>new OffscreenCanvas(1,1)};\n`+source+`
      const start=performance.now(),canvas=PP.CROWN_INK.paint(256,true,true),made=performance.now();
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      for(let i=0;i<pixels.length;i+=4){
        const a=pixels[i+3]/255;
        pixels[i]*=a;pixels[i+1]*=a;pixels[i+2]*=a;
      }
      self.postMessage({made:made-start,total:performance.now()-start,pixels},[pixels.buffer]);`;
    const worker=await new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
      const w=new Worker(url),start=time();
      const stop=()=>{w.terminate();URL.revokeObjectURL(url);};
      w.onerror=e=>{stop();reject(Error(e.message));};
      w.onmessage=({data:q})=>{
        stop();resolve({paint:q.made,total:q.total,received:time()-start,original:diff(native,q.pixels),software:diff(cpu,q.pixels)});
      };
    });
    // 保留原始 HTML 画布的抗锯齿，另一组仅把像素读取交给离屏画布。
    const snapshot=await new Promise((resolve,reject)=>{
      const src=`self.onmessage=({data:b})=>{
        const start=performance.now(),ctx=new OffscreenCanvas(b.width,b.height).getContext('2d');
        ctx.drawImage(b,0,0);b.close();
        const pixels=ctx.getImageData(0,0,256,24*256).data;
        for(let i=0;i<pixels.length;i+=4){
          const a=pixels[i+3]/255;
          pixels[i]*=a;pixels[i+1]*=a;pixels[i+2]*=a;
        }
        self.postMessage({total:performance.now()-start,pixels},[pixels.buffer]);
      };`;
      const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'})),w=new Worker(url),start=time();
      const done=()=>{w.terminate();URL.revokeObjectURL(url);};
      w.onerror=e=>{done();reject(Error(e.message));};
      const board=P.CROWN_INK.paint(256,true,true),draw=time();
      createImageBitmap(board).then(image=>{
        const copied=time();
        w.postMessage(image,[image]);
        const sent=time();
        w.onmessage=({data:q})=>{
          done();
          const received=time()-start,raw=measuredPixels(board);
          board.width=board.height=1;
          resolve({paint:draw-start,copy:copied-draw,transfer:sent-copied,
            total:q.total,received,original:diff(native,q.pixels),sameSurface:diff(raw,q.pixels)});
        };
      },e=>{done();reject(e);});
    });
    if(preview){
      const sheet=document.createElement('canvas');
      sheet.width=768;sheet.height=3*256;
      const x=sheet.getContext('2d');
      for(const [i,k] of [0,10,19].entries()){
        const clean=src=>src.slice(4*pixel*k,4*pixel*(k+1));
        const left=clean(native),right=clean(cpu),gap=clean(native);
        for(let j=0;j<left.length;j+=4){
          for(let t=0;t<3;t++)gap[j+t]=Math.min(255,Math.abs(left[j+t]-right[j+t])*3);
          left[j+3]=right[j+3]=gap[j+3]=255;
        }
        for(const [q,bytes] of [left,right,gap].entries())x.putImageData(new ImageData(bytes,256,256),q*256,i*256);
      }
      window.coastPreview=sheet.toDataURL('image/png');
    }
    // 用正式入口和实际允许/拒绝后台任务的时序跑，不等待绘制路径去补齐传输。
    const engine=P.CROWN_INK;
    const nativeCPU=sample(false);
    const defer=window.setTimeout,slices=[];
    const start=time();
    let call;
    try{
      window.setTimeout=function(fn,delay,...args){
        if(fn?.name!=='draw'||delay!==0)return defer.call(this,fn,delay,...args);
        return defer.call(this,function(...a){
          const t=time();
          try{return fn.apply(this,a);}finally{slices.push(time()-t);}
        },delay,...args);
      };
      const task=engine.prepare(gl);
      call=time()-start;
      if(!task||engine.prepare(gl)!==task)throw Error('重复或未启动的后台任务');
      if(!await task)throw Error('未完成冠层传输');
    }finally{window.setTimeout=defer;}
    const ready=time()-start;
    const map=engine.take(gl,'crown'),soil=engine.take(gl,'soil'),gravel=engine.take(gl,'gravel');
    if(!map||!soil||!gravel||engine.take(gl,'crown'))throw Error('贴图没有一次性交接');
    const bytes=map.byteLength+soil.pixels.byteLength+gravel.pixels.byteLength;
    const real=diff(nativeCPU,map);
    const compare=(a,b)=>{
      if(a.length!==b.length)throw Error('尺寸错误');
      let different=0,peak=0,dark=0;
      for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
        different++;peak=Math.max(peak,Math.abs(a[i]-b[i]));
        if(i%4===3)dark++;
      }
      return {bytes:b.length,different,peak,dark};
    };
    // 室内图案是带色彩配置文件的 WebP。只用独立上下文核对四个已上传的真实面，
    // 不在游戏逐帧读像素，也不把主线程读取的时长算作新入口的渲染时间。
    async function compareRoom(){
      const art=new Image();
      art.src=P.ROOM_INK;
      await art.decode();
      const w=256,h=1024,sheet=document.createElement('canvas');
      sheet.width=w;sheet.height=h;
      const ctx=sheet.getContext('2d',{alpha:true,willReadFrequently:true}),begin=time();
      ctx.drawImage(art,0,0);
      const raw=ctx.getImageData(0,0,w,h).data,copy=time()-begin;
      const target=gl.TEXTURE_2D_ARRAY,tex=gl.createTexture(),fb=gl.createFramebuffer();
      gl.bindTexture(target,tex);
      gl.texStorage3D(target,1,gl.RGBA8,w,w,4);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      function upload(image){
        const start=time();
        gl.texSubImage3D(target,0,0,0,0,w,w,4,gl.RGBA,gl.UNSIGNED_BYTE,image);
        const ms=time()-start,data=new Uint8Array(w*h*4);
        for(let layer=0;layer<4;layer++){
          gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,0,layer);
          if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('房间图层不完整');
          gl.readPixels(0,0,w,w,gl.RGBA,gl.UNSIGNED_BYTE,data.subarray(layer*w*w*4));
        }
        if(gl.getError()!==gl.NO_ERROR)throw Error('室内图层读取出错');
        return {data,ms};
      }
      const native=upload(art),pixels=upload(raw);
      gl.deleteFramebuffer(fb);gl.deleteTexture(tex);
      return {copy,native:native.ms,bitmap:pixels.ms,transfer:compare(native.data,pixels.data)};
    }
    const room=await compareRoom();
    const land=compare(P.SWARD_INK.soil().pixels,soil.pixels);
    const pebble=compare(P.SWARD_INK.gravel().pixels,gravel.pixels);
    const repeats=[];
    // 同一个画面在相同设备上重新光栅化也可能产生差异，每次用转交那一张的原图作逐像素对照。
    const oldBitmap=window.createImageBitmap;
    let raw;
    try{
      window.createImageBitmap=async board=>{
        const image=await oldBitmap(board);
        raw=measuredPixels(board);
        return image;
      };
      for(let i=0;i<3;i++){
        raw=null;
        if(!await engine.prepare(gl)||!raw)throw Error('未捕获同一画面');
        const copy=engine.take(gl,'crown');
        repeats.push({native:compare(raw,map),transfer:compare(raw,copy)});
        engine.cancel();
      }
    }finally{window.createImageBitmap=oldBitmap;}
    const first=engine.prepare(gl);engine.cancel();
    if(await first||engine.take(gl,'crown'))throw Error('松开入口没有取消');
    const late=engine.prepare(gl);if(engine.take(gl,'soil')||await late)throw Error('未及时到达仍等待贴图');
    const old=P.g3.generation;
    const once=engine.prepare(gl);P.g3.generation=()=>old()+1;
    try{
      if(await once||engine.take(gl,'crown'))throw Error('沿用上一个 GL 代际');
    }finally{P.g3.generation=old;}
    const maker=window.Worker;
    try{window.Worker=undefined;if(engine.prepare(gl))throw Error('没有 Worker 仍占用任务');}
    finally{window.Worker=maker;}
    const resumed=await engine.prepare(gl),fresh=engine.take(gl,'crown');
    if(!resumed||!fresh)throw Error('取消后没有重新接入');
    const again=compare(fresh,map);
    engine.cancel();
    return {gpu,sizes,cross,repeat,software,worker,snapshot,core:{bytes,ready,call,slices,real,again,land,pebble,repeats,room}};
  },{preview:process.argv.includes('--ink-preview'),source});
  fs.writeFileSync(path.join(dir,'alpha.json'),JSON.stringify(data,null,2));
  if(process.argv.includes('--ink-preview')){
    const image=await page.evaluate(()=>window.coastPreview);
    fs.writeFileSync(path.join(dir,'alpha.png'),Buffer.from(image.split(',')[1],'base64'));
  }
  assert(data.cross.rows.every(r=>r.ink>200));
  assert.equal(data.software.identical,data.software.total,'同一软画布重复绘制有差异');
  assert.equal(data.snapshot.sameSurface.identical,data.snapshot.sameSurface.total,'原图与转交有差异');
  assert(data.core.repeats.every(q=>!q.transfer.different),'多次读回有差异');
  assert.equal(data.core.bytes,9240576,'临时像素超出一次批量');
  assert.equal(data.core.real.identical,data.core.real.total,'后台树冠像素和原始读取有差异');
  assert.equal(data.core.again.different,0,'取消重开后图集变了');
  assert.equal(data.core.land.different,0,'草皮有差异');
  assert.equal(data.core.pebble.different,0,'水岸砾石有差异');
  return {offscreen:data.worker.original.identical,snapshot:data.snapshot.original.identical,frames:data.sizes.map(v=>+v.total.toFixed(1)),identical:data.cross.identical,alpha:data.cross.alpha};
},{nativeGPU:true,initialSettings:{mode:'mini',isle:false},viewport:{width:744,height:531},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(e=>{console.error(e);process.exitCode=1;});
