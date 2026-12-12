// node scripts/test-treasures.cjs [output-folder]
// 用游戏的图鉴渲染器逐物验证实际网格。只需要 Node，无浏览器、无显卡、无玩家存档。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const output=process.argv[2];
if(output)fs.mkdirSync(output,{recursive:true});
const {P,context,load,econ}=require('./isolated-castle.cjs')();
context.document.createElement=type=>{
  assert.equal(type,'canvas');
  const c={getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:img=>{c.pixels=img.data;}})};
  return c;
};
load('js/atelier');load('js/aqua3d');load('art/meshes/cityTreasures');
const relics=P.FORT.RELICS,entries=P.ATELIER.collect('city');
assert.equal(relics.length,8);
assert.equal(entries.length,8);
const result=[];
function write(name,w,h,pixels){
  if(!output)return;
  const size=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b;};
  const crc32=b=>{
    let c=-1;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}
    return ~c;
  };
  const chunk=(tag,data)=>{
    const body=Buffer.concat([Buffer.from(tag),data]);return Buffer.concat([size(data.length),body,size(crc32(body))]);
  };
  const raw=Buffer.alloc(h*(w*4+1));
  for(let y=0;y<h;y++)raw.set(pixels.subarray(y*w*4,(y+1)*w*4),y*(w*4+1)+1);
  fs.writeFileSync(path.join(output,name+'.png'),Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.concat([size(w),size(h),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))
  ]));
}
function gallery(name,w,h,frame){
  const width=w*4,height=h*2,img=new Uint8ClampedArray(width*height*4);
  for(const [i,r] of relics.entries()){
    const data=frame(r,w,h).pixels;
    let count=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const j=(x+y*w)*4,k=(i%4*w+Math.floor(i/4)*h*width+x+y*width)*4,a=data[j+3]/255;
      if(a>.5)count++;
      if(x<4||y<4||x>=w-4||y>=h-4)assert.equal(a,0,'超出画面 '+r.id);
      const light=Math.min(1,Math.hypot(x/w-.5,y/h-.43)*1.61);
      for(let c=0;c<3;c++)img[k+c]=data[j+c]*a+([57,107,111][c]-light*[28,49,46][c])*(1-a);
      img[k+3]=255;
    }
    assert(count>w*h*.011,'模型投影缺失 '+r.id+' '+count);
  }
  write(name,width,height,img);
}
for(const r of relics){
  const name='city_'+r.id;
  const m=P.ATELIER.model(name),points=m.v;
  assert([points,m.f].every(a=>a.every(Number.isFinite)));
  const tri=m.f.length/4;
  assert(tri>130&&tri<2400);
  const lo=[1,1,1],hi=[-1,-1,-1];
  for(let j=0;j<points.length;j+=6){
    const d=Math.hypot(points[j+3],points[j+4],points[j+5]);
    assert(Math.abs(1-d)<.003,'异常法线 '+name+' '+d);
    for(let i=0;i<3;i++){
      lo[i]=Math.min(lo[i],points[j+i]);hi[i]=Math.max(hi[i],points[j+i]);
    }
  }
  assert(Math.max(...hi)<.265&&Math.min(...lo)>-.265&&hi[2]-lo[2]>.292,name);
  result.push({id:r.id,tri,materials:m.palette.length,z:[lo[2],hi[2]]});
}
for(const [slug,yaw] of [['near',2.85],['back',-.44],['edge',1.32]]){
  gallery(slug,222,225,(r,w,h)=>P.ATELIER.card('city_'+r.id,w,h,{yaw,pitch:.147}));
}
load('js/archive');load('js/exhibit');
const D=P.FURN,X=P.EXHIBIT;
const cases=()=>D.owned(econ).filter(k=>D.D[k].exhibit);
assert.equal(cases().length,0);
econ.relics={};
for(const r of relics)econ.relics[r.id]=true;
assert.equal(cases().length,8);
assert.equal(X.number({tone:-9}),0);
let checks=0;
function build(r,rotation,tone){
  const f=X.stamp(r.id);
  const it={u:0,v:0,f,r:rotation,room:'library',tone};
  const m=new P.g3.Mesh(),[x0,y0,x1,y1]=D.rect(it);
  D.build(m,[it],{S:P.FORT.FS});
  assert.equal(m.m.length*3,m.p.length);
  assert.equal(m.p.length,m.c.length);
  assert.equal(m.p.length,m.n.length);
  assert([m.p,m.n,m.c,m.w].every(a=>a.every(Number.isFinite)),'不合法顶点 '+f);
  assert(m.m.every(k=>Math.floor(k/32)===D.PICK0),'拾取编号丢失 '+f);
  for(let j=0;j<m.p.length;j+=3){
    const x=m.p[j],y=m.p[j+1],z=m.p[j+2];
    assert(x>x0&&x<x1&&y>y0&&y<y1&&z>=0&&z<10*P.FORT.FS,'超出底座或异常高度 '+JSON.stringify({f,x,y,z,x0,x1,y0,y1}));
  }
  return m;
}
for(const r of relics){
  const f=X.stamp(r.id),colors=new Set();
  for(let t=0;t<X.paints;t++){
    colors.add(X.title({tone:t}));
    for(let rot=0;rot<4;rot++){
      build(r,rot,t);checks++;
    }
  }
  assert.equal(colors.size,X.paints);
  econ.layout.push({f,room:'library'});
  assert(!cases().includes(f));
  assert.equal(X.room(econ)[r.id],'library');
  econ.layout.pop();
  assert(cases().includes(f));
}
function render(r,w,h,yaw){
  const m=build(r,0,relics.indexOf(r)%X.paints);
  const n=m.m.length,src=Uint32Array.from({length:n},(_,i)=>i*3);
  return P.previewModel(()=>({
    n,src,index:src,P:m.p.map((v,i)=>i%3===2?v*(1.155/2.83):v),N:m.n,C:m.c,
    M:Uint8Array.from({length:n/3},(_,i)=>m.m[i*3]%32)
  }),'exhibit'+r.id+yaw,w,h,yaw,.162);
}
gallery('display',218,282,(r,w,h)=>render(r,w,h,2.91));
gallery('behind',218,282,(r,w,h)=>render(r,w,h,-.32));
gallery('profile',218,282,(r,w,h)=>render(r,w,h,1.48));
console.log(JSON.stringify({result,total:result.reduce((v,r)=>v+r.tri,0),checks}));
