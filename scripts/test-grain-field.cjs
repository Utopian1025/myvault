// node scripts/test-grain-field.cjs
// 快速检查上传的数据与解析的曲线之间的偏差。真正的显卡采样见 test-material-seams。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=file=>fs.readFileSync(path.join(__dirname,'../renderer/js',file+'.js'),'utf8').replaceAll('\r','');
const src=source('isle3d'),definition=src.match(/^  function grainLookup\(u\)\{[^]*?^  \}/m)?.[0];
assert(definition);
for(const p of ['isle3d','depthLight','skylands']){
  const expr=source(p).match(/textureLod\(uGrain[^;]+/g);
  assert.deepEqual(expr,['textureLod(uGrain,(p+.125)/512.,0.).r'],p+' 取样位置不一致');
}
let image,calls=0;
const gl={
  TEXTURE0:0,TEXTURE12:12,TEXTURE_2D:1,LINEAR:2,REPEAT:3,R8:4,RED:5,UNSIGNED_BYTE:6,
  TEXTURE_MIN_FILTER:8,TEXTURE_MAG_FILTER:9,TEXTURE_WRAP_S:10,TEXTURE_WRAP_T:11,
  createTexture(){return {};},activeTexture(unit){assert.equal(unit,this.current===12?0:12);this.current=unit;},bindTexture(){},
  texParameteri(t,mode,type){assert.equal(type,mode<=9?gl.LINEAR:gl.REPEAT);},
  texImage2D(t,lv,format,w,h,border,chan,bit,data){
    assert.deepEqual([format,w,h,chan,bit],[gl.R8,2048,2048,gl.RED,gl.UNSIGNED_BYTE]);
    image=data;calls++;
  },
  uniform1i(loc,slot){assert.equal(slot,12);}
};
vm.runInNewContext('let grainTex;'+definition+';for(let n=0;n<4;n++)grainLookup({uGrain:1});',{gl});
assert.equal(gl.current,0);assert.equal(calls,1);assert.equal(image.length,4194304);
const hash=(x,y)=>{
  let k=Math.imul(x,1597334677)+Math.imul(y,3812015801)+2654435769;
  k=Math.imul(k^(k>>>16),2246822519);
  k=Math.imul(k^(k>>>13),3266489917);
  return (k^(k>>>16))>>>24;
};
const floor=Math.floor,mix=(a,b,f)=>a+(b-a)*f,s=t=>t*t*(3-2*t);
const wrap=x=>((x+256)&511)-256;
const tap=(x,y)=>image[2048*(y&2047)+(x&2047)];
function bilinear(x,y){
  const i=floor(x),j=floor(y);
  return mix(mix(tap(i,j),tap(i+1,j),x-i),mix(tap(i,j+1),tap(i+1,j+1),x-i),y-j);
}
let error=0,peak=0,count=0;
for(let y=-256;y<256;y++)for(let x=-256;x<256;x++){
  const a=hash(x,y),b=hash(wrap(x+1),y),c=hash(x,wrap(y+1)),d=hash(wrap(x+1),wrap(y+1));
  assert.equal(tap(4*x,4*y),a);
  for(let k=0;k<4;k++){
    const u=(k+.431)/4,v=((3*k+2)%4+.367)/4;
    const truth=mix(mix(a,b,s(u)),mix(c,d,s(u)),s(v));
    const sample=bilinear((x+u)*4,(y+v)*4);
    const delta=Math.abs(truth-sample);
    peak=Math.max(peak,delta);error+=delta;count++;
    if(x===-256||y===255)assert(Math.abs(sample-bilinear(4*(x+512+u),4*(y-512+v)))<1e-8);
  }
}
console.log({cells:512**2,count,uploads:calls,peak,mean:error/count,bytes:image.length});
assert(peak<12&&error/count<2.6,'曲线有明显偏差');
