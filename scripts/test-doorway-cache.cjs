// 门内离屏缓冲、缓存键与降级。只模拟资源接口和绘制回调，不声称在这里测到了显卡表现。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
let now=10,scale=0,serial=0,activeTimer=0;
const timers=new Map(),P={isle:{fpState:()=>({_pace:{tier:scale}})}};
const warnings=[];
const env={window:{PP:P},performance:{now:()=>now},console:{warn:m=>warnings.push(m)},
  setTimeout(fn,ms){const id=++activeTimer;timers.set(id,{at:now+ms,fn});return id;},
  clearTimeout(id){timers.delete(id);}};
const advance=ms=>{
  now+=ms;
  for(const [id,task]of timers)if(task.at<=now){timers.delete(id);task.fn();}
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../renderer/js/doorway.js'),'utf8'),env);
const D=P.DOORWAY,live=new Set(),checks=[];
function resource(kind){const obj={kind,id:++serial};live.add(obj);return obj;}
function drop(kind,res){if(!res)return;assert.equal(res.kind,kind);assert.ok(live.delete(res),'重复释放 '+res.id);}
const gl={
  status:[],FRAMEBUFFER_COMPLETE:1,createFramebuffer(){return resource('fb');},deleteFramebuffer:r=>drop('fb',r),
  createTexture(){return resource('texture');},deleteTexture:r=>drop('texture',r),
  createRenderbuffer(){return resource('depth');},deleteRenderbuffer:r=>drop('depth',r),
  checkFramebufferStatus(){return this.status.shift()??this.FRAMEBUFFER_COMPLETE;},
  bindFramebuffer(){},bindTexture(){},bindRenderbuffer(){},activeTexture(){},texParameteri(){},texStorage2D(){},
  framebufferRenderbuffer(){},framebufferTexture2D(){},renderbufferStorage(){},drawBuffers(){},readBuffer(){},
  disable(){},colorMask(){},depthMask(){}
};
const f={eye:[-5,0,5],yaw:0,pitch:-.05,fov:1.2};
const req={from:{u:0,v:0,z:0,nx:1,ny:0},to:{u:0,v:20,z:3,nx:0,ny:1},key:1,
  frame:()=>({meshes:[req.key],options:{time:500,rain:.8,flakes:.15}})};
const o={fp:f,beyond:req,time:50,msaa:true};
let out,draws=0;
function draw(s,opts){
  out=opts;draws++;
  if(opts.portShadow)opts.portShadow.key=s[0];
}
function display(w=1920,h=1080){
  const v=D.render(gl,draw,o,w,h);
  assert.ok(live.has(v),'返回已释放的纹理');
  assert.ok(timers.size===1&&live.size<=5);
  return v;
}
const start=display();
assert.ok(out.scissor&&!out.msaa);
assert.ok(out.scissor[2]*out.scissor[3]<out.w*out.h*.17);
assert.equal(out.w,1920);assert.equal(out.h,1080);
assert.equal(out.rain,.8);assert.equal(out.flakes,.15);assert.equal(out.time,50);
assert.equal(out.portShadow.size,2048);assert.equal(out.portShadow.key,1);
const light=out.portShadow;
assert.equal(display(),start);assert.equal(draws,1);
f.eye[0]-=.01;
assert.equal(display(),start);assert.equal(draws,2);assert.equal(out.portShadow,light);
req.key=2;assert.equal(display(),start);assert.equal(draws,3);
assert.equal(out.portShadow.key,2);
assert.equal(D.stats().shadowPasses,2);assert.equal(D.stats().shadowHits,1);
checks.push('镜头一动当帧更新，静止才复用，换门失效但缓冲复用');
f.eye[0]=-.16;
assert.equal(display(),start);assert.ok(out.msaa&&out.contactShadows&&!out.scissor);
assert.equal(out.portShadow,light);assert.equal(serial,5);
assert.equal(D.render(gl,draw,{...o,portTarget:{}},1920,1080),null);
assert.equal(D.render(gl,draw,{...o,pickAt:true},1920,1080),null);
assert.equal(D.render(gl,draw,{...o,fp:{...f,yaw:Math.PI}},1920,1080),null);
checks.push('近处共享多重采样，不递归绘制，不争抢拾取，不绘制身后');
scale=4;assert.notEqual(display(),start);
assert.equal(out.portShadow.size,1024);assert.ok(out.w*out.h<1182500);
assert.ok(out.scissor&&!out.msaa&&!out.motionShadows&&!out.contactShadows);
assert.equal(live.size,5);assert.equal(live.has(start),false);assert.equal(live.has(light.tex),false);
const reduced=out.portShadow;
display(350,298);assert.equal(out.w,350);assert.equal(out.h,298);assert.equal(out.portShadow,reduced);
assert.ok(out.msaa&&out.motionShadows&&out.contactShadows&&!out.scissor);
checks.push('低配保留树影，小窗像素不再缩水，只有一张对岸投影');
advance(14000);display(350,298);advance(1200);assert.equal(live.size,5);
advance(14000);assert.equal(live.size,0);assert.equal(timers.size,0);
checks.push('静置后释放，不误收刚回头看的画面');
scale=0;
gl.status=[0,1,1];display();
assert.ok(out.w*out.h<=522000&&out.portShadow);
assert.equal(D.stats().fallbacks,1);assert.equal(live.size,5);
D.drop(gl);assert.equal(live.size,0);
gl.status=[1,0];display();assert.equal(out.shadow,false);assert.equal(live.size,3);
assert.equal(D.stats().shadowMisses,1);assert.equal(warnings.length,1);
advance(200);display();assert.equal(live.size,3);
advance(14820);display();assert.equal(live.size,5);
checks.push('分配失败则缩小成像，投影不可用仍保留透门实景，稍后自愈');
for(let i=0;i<140;i++){
  req.key=i%15;f.eye[0]=-(.1+(i%13));
  scale=i%5;display(i%2?1280:1920,i%2?720:1080);
  if(i%6===0){D.drop(gl);assert.equal(live.size,0);assert.equal(timers.size,0);}
}
D.drop(gl);D.drop(gl);
assert.equal(live.size,0);assert.equal(timers.size,0);assert.equal(D.stats().estimatedBytes,0);
checks.push('连续换门与窗口，重复退出仍成对回收');
console.log(JSON.stringify({checks,allocated:serial,remaining:live.size,stats:D.stats()}));
