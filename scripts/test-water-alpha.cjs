// DESKTOPIA_GPU=1 node scripts/test-water-alpha.cjs
// 读回当前帧的 RGBA，分别验证空底、池底、水下仰视、透明边缘，不更改玩家存档。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const check=(v,msg)=>{if(!v)throw Error(msg);};
async function probe(page){
 const info=await page.evaluate(async()=>{
  const g=PP.g3,options={w:256,h:256,vox:false,msaa:true,shadow:false,time:1.33,day:1,
    center:[5,0,4],radius:20,lake:[5,0,30,0],skyTop:[.54,.68,.91],skyBot:[.79,.85,.92]};
  if(!g.init()||!await g.fullWorld())throw Error('水面程序未完成');
  const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const driver=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
  const plane=(z,col,id)=>{
   const m=new g.Mesh();m.quad([.1,-28,z],[46,-28,z],[46,28,z],[.1,28,z],col,id);return g.upload(m);
  };
  const sheet=plane(0,'#678f99',g.MAT.lake),floor=plane(-3,'#ceaf87',g.MAT.flat),sky=plane(3,'#d1e4f3',g.MAT.flat);
  const cases={},pick=(x,y)=>{
   const color=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,color);
   return Array.from(color);
  };
  for(const [type,coast]of Object.entries({pond:0,brook:-2,loch:-1,sea:1})){
   const set=cases[type]={};
   const shot=(tag,pieces,changes={},up=false)=>{
    const fp={eye:[0,0,up?-4:4],yaw:0,pitch:up?.33:-.33,fov:1.1};
    g.draw(pieces,{...options,fp,coast,...changes});
    set[tag]=[[128,128],[91,94],[176,100],[141,64]].map(([x,y])=>pick(x,up?255-y:y));
    if(gl.getError())throw Error(type+' '+tag+' WebGL 错误');
   };
   shot('empty',[sheet]);shot('dry',[sheet],{contactShadows:false});shot('single',[sheet],{msaa:false});
   shot('floor',[sheet,floor]);shot('up',[sheet],{},true);shot('sky',[sheet,sky],{},true);
   shot('background',[]);
  }
  for(const item of [sheet,floor,sky])g.release(item);
  return {driver,cases};
 });
 if(process.env.DESKTOPIA_GPU==='1')check(info.driver&&!/swiftshader|llvmpipe/i.test(info.driver),'缺硬件');
 for(const [id,d]of Object.entries(info.cases)){
  for(const [tag,pixels]of Object.entries(d)){
   const alpha=pixels.map(p=>p[3]);
   if(tag==='background')check(alpha.every(a=>a===0),id+' 清屏不透明');
   if(['floor','sky'].includes(tag))check(alpha.every(a=>a===255),id+' 有底材仍透底 '+tag+' '+alpha);
   if(id!=='sea'&&['empty','dry','single'].includes(tag))check(alpha.every(a=>a>20&&a<250),id+' 空背景水面 '+tag+' '+alpha);
   check(pixels.every(p=>p.slice(0,3).every(v=>v<=p[3]+1)),id+' 预乘色越界 '+tag);
  }
 }
 return info;
}
runPlaytest(probe,{setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
 .catch(e=>{console.error(e);process.exitCode=1;});
