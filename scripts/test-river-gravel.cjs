// node scripts/test-river-gravel.cjs
// 直接生成正式砾石图，核对四边、明暗分布、疏密和上下文恢复。渲染与水面合成另验。
'use strict';
const assert=require('node:assert/strict');
let generation=3;
global.window={PP:{g3:{generation:()=>generation}}};
require('../renderer/js/swardInk');
const {gravel,bind}=window.PP.SWARD_INK;
const start=performance.now(),{n,pixels,count}=gravel(),ms=performance.now()-start;
assert(n<=512&&pixels.length===n*n*4);
assert.deepEqual(gravel().pixels,pixels,'进图重排了石群');
const at=(x,y)=>pixels[((y+n)%n*n+(x+n)%n)*4+3];
const bin=[0,0,0,0],sparse=[];
let change=0,across=0,samples=0;
for(let j=0;j<n;j+=32)for(let i=0;i<n;i+=32){
  let filled=0;
  for(let y=j;y<j+32;y++)for(let x=i;x<i+32;x++){
    const a=at(x,y),dx=Math.abs(a-at(x-1,y)),dy=Math.abs(a-at(x,y-1));
    bin[a<96?0:a===96?1:a<194?2:3]++;
    if(a>193)filled++;
    if(!x)across+=dx;
    if(!y)across+=dy;
    change+=dx+dy;samples+=2;
  }
  sparse.push(filled/1024);
}
const occupancy=bin[3]/(n*n),span=Math.max(...sparse)-Math.min(...sparse);
assert(occupancy>.117&&occupancy<.39&&span>.32,'河床没有疏密变化');
assert(bin[0]>.058*n*n&&bin[1]>.31*n*n&&bin[2]>.024*n*n,'缺少石面、半埋的边、接触影或裸砂');
assert(across/(n*2)<change/samples*1.47,'两张石床交界出现硬缝');
let uploads=0,uses=0;
const mock={
  TEXTURE0:0,TEXTURE15:15,activeTexture(i){this.unit=i;},
  bindTexture(){assert.equal(this.unit,15);uses++;},
  createTexture(){return {};},texParameteri(){},generateMipmap(){},
  texImage2D(t,l,f,w,h,z,format,type,buffer){
    uploads++;assert.equal(w*h*4,pixels.length);assert.deepEqual(buffer,pixels);
  },
  uniform1i(u,i){assert.equal(i,15);}
};
bind(mock,{});assert.equal(uses,0);
for(let i=0;i<4;i++)bind(mock,{uGravel:1});
assert.equal(uploads,1);
generation++;
bind(mock,{uGravel:1});
assert.equal(uploads,2);assert.equal(uses,5);assert.equal(mock.unit,0);
console.log(JSON.stringify({n,count,ms,bin,occupancy,span,border:across/2/n,mean:change/samples,uploads,uses}));
