// DESKTOPIA_GPU=1 node scripts/test-country-motes.cjs [--fallback]
// 一像素深度拾取。微物在画面里正常遮光，准星和点击透过它，0 号实体仍挡住后面。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fallback=process.argv.includes('--fallback'),native=process.env.DESKTOPIA_GPU==='1';
runPlaytest(page=>page.evaluate(async({fallback,native})=>{
  const g=PP.g3,check=(v,why)=>{if(!v)throw Error(why);};
  check(g.init(),'WebGL 不可用');
  const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const driver=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
  if(native)check(driver&&!/swiftshader|llvmpipe/i.test(driver),'没有使用硬件 '+driver);
  const tag=g.PICK_THROUGH;
  check(tag>65535,'微物不得占用有效的双字节编号');
  const counts={};
  const env=PP.env.get();
  PP.env.get=()=>({...env,fx:{rain:0,wind:.23,snow:0}});
  for(const [id,phase]of [['garden','day'],['orchard','day'],['jungle','night']]){
    const m=PP.DEST.dyn(id,{season:'summer',phase,t:.69,player:PP.DEST.spawn(id)});
    const marked=m.m.filter(v=>(v>>5)===tag).length;
    check(marked>0&&m.pick!==tag,id+' 微物未单独标记');
    counts[id]=marked/3;
  }
  const wet=PP.DEST.dyn('garden',{season:'winter',phase:'day',t:.69});
  check(!wet.m.some(v=>(v>>5)===tag),'积雪时仍有蝶群');
  const clear=PP.env.get();
  PP.env.get=()=>({...clear,fx:{storm:true,rain:1,wind:.99}});
  const squall=PP.DEST.dyn('jungle',{season:'summer',phase:'night',t:.69});
  check(!squall.m.some(v=>(v>>5)===tag),'暴雨时雨林岸边仍有飞萤');
  PP.env.get=()=>clear;
  let reads=0,pbo=0,asyncBits=0,color=0;
  if(fallback)gl.createQuery=()=>null;
  for(const k of ['getBufferSubData','beginQuery']){
    const f=gl[k].bind(gl);
    gl[k]=function(...args){
      if(k==='getBufferSubData'&&args[0]===gl.PIXEL_PACK_BUFFER)pbo++;
      if(k==='beginQuery'&&args[0]===gl.ANY_SAMPLES_PASSED)asyncBits++;
      return f(...args);
    };
  }
  const options={w:113,h:75,k:4,ox:113/8,oy:75/8,camC:[0,0],day:1,time:1,vox:false,shadow:false,msaa:false};
  const at=[56,37],pixel=()=>{
    const a=new Uint8Array(4);gl.readPixels(...at,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);
    return Array.from(a);
  };
  for(const view of ['first','wide','mirror','world']){
    const fp=view==='first'||view==='world';
    const opts={...options,mirror:view==='mirror',occ:view==='world'};
    // 遮挡层走完整着色器。让测试三角面处于角色遮挡范围，避免提前裁掉整幅采样。
    if(opts.occ)opts.pets=[[.5,opts.h-.5,100,-30,-30]];
    if(fp)opts.fp={eye:[0,0,0],pitch:0,yaw:0,fov:1.25};
    const shape=(id,front,mat=0)=>{
      const m=new g.Mesh().pk(id);
      const x=front?1:fp?2:0;
      const p=(y,z)=>fp?[x,y,z]:[x-y,x+y,z+2*x];
      m.tri(p(-2,-4),p(2,-4),p(0,4),front?'#ee4931':'#244bb7',mat);
      return g.upload(m,null,front);
    };
    const sample=async(scene,want)=>{
      const click=g.draw(scene,{...opts,pickAt:at});
      check(click===want,view+' 点击 '+click+'，目标 '+want);
      check(g.draw(scene,{...opts,pickAt:at,hover:true})===null,view+' 悬停同步返回');
      const t=performance.now();
      let value;
      do{
        await new Promise(resolve=>setTimeout(resolve,5));value=g.readHover();
      }while(value===null&&performance.now()-t<3500);
      check(value===want&&g.readHover()===-1,view+' 悬停 '+value+'，目标 '+want);
      reads++;
    };
    const wall=shape(0,true),crop=shape(7114,false),mote=shape(tag,true);
    await sample([mote],-1);
    await sample([mote,crop],7114);
    await sample([crop,mote],7114);
    await sample([crop,wall],0);
    for(const id of [0,1,255,256,PP.FURN.PICK0,7422,32768,65534,65535]){
      const target=shape(id,false);
      await sample([target,mote],id);
      g.release(target);
    }
    if(!opts.occ){
      const visible=scene=>{g.draw(scene,opts);return pixel();};
      const a=visible([crop]),b=visible([crop,wall]),c=visible([crop,mote]);
      check(a[2]>a[0]&&b[0]>b[2]&&b.every((v,k)=>v===c[k]),view+' 颜色异常 '+[a,b,c]);
      color++;
    }
    for(const mat of [g.MAT.glow,g.MAT.leaf,g.MAT.moss]){
      const i=shape(tag,true,mat);
      await sample([crop,i],7114);g.release(i);
    }
    for(const obj of [mote,wall,crop])g.release(obj);
    check(gl.getError()===gl.NO_ERROR,view+' 图形错误');
  }
  check(fallback?pbo===reads&&!asyncBits:asyncBits===17*reads&&!pbo,'读取路径与预期不符');
  return {driver,fallback,counts,reads,color,pbo,asyncBits};
},{fallback,native}),{
  nativeGPU:native,setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})
}).catch(e=>{console.error(e);process.exitCode=1;});
