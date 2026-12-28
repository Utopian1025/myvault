// 独立灯光台，不替换玩家数据。输出包含俯视、后随、舱内和靠岸三个尺度。
'use strict';
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
require('node:os').setPriority(16);
const out=process.argv[2];if(!out)throw Error('缺实拍输出目录');fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  if(!await page.evaluate(()=>!!PP.SKIFF3D))await page.addScriptTag({path:path.resolve(__dirname,'../renderer/js/skiff3d.js')});
  const ids=await page.evaluate(()=>{
    const P=window.PP,g=P.g3,K=2.83/1.155;
    if(!g.init())throw Error('无法启用 WebGL2');
    const gl=g.canvas().getContext('webgl2');
    const canvas=document.createElement('canvas');
    const w=1056,h=656;canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d'),back=ctx.createLinearGradient(0,0,0,h);
    back.addColorStop(0,'#86b0c4');back.addColorStop(1,'#fbefca');
    const shots={
      captain:['cat',null,1,{cabin:true}],bear:['polarbear',null,1,{cabin:true}],duck:['duck',null,1,{cabin:true}],
      steep:['chick',null,1,{cabin:true,roll:.37,pitch:.195}],
      yaw:['rabbit',[-10.16,.24,12],1,{steer:.831,roll:.37,pitch:.185}],
      halfway:['cow',[3.1,-3.83,7],0,{rise:.7}],
      bow:['cat',[7,-6.4,15],1],stern:['cat',[-8,4,12],1],top:['rabbit',[-.2,-.24,29],1],
      dock:['cat',[5.2,-5.4,9],0],standing:['cat',[5.2,-5.4,9],0,{rise:0}],
      follow:['duck',[-9,.15,10.95],1],hand:['cat',[2.44,-2.14,7.61],1,{steer:.65}],
      inside:['cat',null,1,{steer:-.633}],near:['penguin',[1.343,2.384,7.744],.36],
      port:['monkey',[.35,8.87,7.902],.65],park:['cat',[4.793,5,9],0,{moored:true}]
    };
    let prev;
    window.skiffShot=name=>{
      const [sp,pos,wing,options]=shots[name],p=P.Pet.create(sp,P.SPECIES[sp].coats[0],sp,{shiny:false});
      const o={u:0,v:0,z:0,yaw:0,t:1.342,steer:.218,wing,power:.52,speed:17,cockpit:!pos,light:.45,...options};
      const a=P.SKIFF3D.build(p,o);
      const obj=o.moored?P.SKIFF3D.moored(o):a.mesh;
      const target=name==='hand'||name==='near'?[0,0,4.603]:a.focus;
      const eye=pos||a.eyes;
      const yaw=pos?Math.atan2(target[1]-pos[1],target[0]-pos[0]):0;
      const pitch=pos?Math.atan2(target[2]-pos[2],K*Math.hypot(target[0]-pos[0],target[1]-pos[1])):o.cabin?(o.pitch||0)-.174:-1.098;
      const fp={eye,yaw,pitch,fov:pos?.848:o.cabin?1.475:1.456};
      const opts={w,h,k:1,ox:0,oy:0,camC:[0,0],center:[0,0,3],radius:22,fp,shadow:true,msaa:true,
        sun:[.546,-.44,.816],sunCol:[.798,.742,.641],sky:[.679,.734,.794],gnd:[.498,.46,.418],day:1,time:1.342,vox:false};
      prev=g.upload(obj,prev,true);
      const view=g.draw([prev],opts);
      ctx.fillStyle=back;ctx.fillRect(0,0,w,h);ctx.drawImage(view,0,0,w,h);
      if(gl.getError()||gl.isContextLost())throw Error('飞行艇渲染失败 '+name);
      return canvas.toDataURL().split(',')[1];
    };
    return Object.keys(shots);
  });
  for(const name of ids){
    const s=await page.evaluate(name=>window.skiffShot(name),name);
    fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(s,'base64'));
  }
  return ids;
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1080,height:706},async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(e=>{console.error(e);process.exitCode=1;});
