// node scripts/test-benthos.cjs OUT [brook,lake,desert,metro,jungle,beach,sea] [summer,winter]
// 检查独立沉水植物层的根茎、叶面和首尾编码。不依赖上方水面或泡沫遮挡。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const D=P.DEST,T=P.BENTHOS,{sin,cos,floor,min,max}=Math;
const [out,places=Object.keys(T.coords).join(','),seasons='summer,winter']=process.argv.slice(2);
assert(out);fs.mkdirSync(out,{recursive:true});
const results=[];
function flow(x,y,z,w,time,growth){
  const pack=(w-4)*8192,t=floor(pack%8)*.25,bend=floor(pack*32)%16/15;
  const a=floor(pack/16)%32*.19634954,rank=floor(pack/512)/16;
  const phase=x*1.37+y*.84+6.23*rank+2.075*t-time*1.254;
  const wave=sin(phase)+.391*sin(phase*1.96+rank);
  const wind=time*2.5+x*.45+y*.33,amp=t*bend*.053*.23;
  const slide=t*t*bend*.021*cos(phase),sway=t*t*bend*.034*wave;
  const X=x+slide*cos(a)-sway*sin(a)+sin(wind)*amp;
  const Y=y+slide*sin(a)+sway*cos(a)+cos(wind*.83+1.3)*amp*.8;
  const Z=z+t*bend*(.054*wave-.046-.234*(1-growth))+sin(wind*1.31+z*.5)*amp*1.2;
  return [X,Y,Z,t];
}
for(const id of places.split(','))for(const season of seasons.split(',')){
  const m=new P.g3.Mesh(),level=D.B[id].wl,bed=(x,y)=>D.bed(id,x,y);
  T.room(m,id,level,bed,season);
  const r={id,season,total:m.w.length/3,faces:0,roots:0,tips:0,phases:0,samples:0,min:Infinity,
    high:-Infinity,rootGap:-Infinity,lagoon:0,folded:0,hits:0};
  const sample=(x,y,z,t,source)=>{
    const gap=z-bed(x,y),top=z-level;
    assert(Number.isFinite(gap+top));
    if(t===0){r.rootGap=max(r.rootGap,gap);return;}
    if(t<.23)return; // 叶鞘在入泥处与土壤相接
    r.samples++;
    if(gap<r.min){r.min=gap;r.worst=[source,x,y,z,t];}
    if(top>r.high)r.high=top;
    if(gap<-.001||top>=0)r.hits++;
  };
  for(let i=0;i<m.w.length;i+=3){
    if(m.w[i]<4||m.w[i]>=5)continue;
    r.faces++;
    for(let j=i;j<i+3;j++){
      const w=m.w[j],pack=(w-4)*8192,t=floor(pack%8);
      assert(w>=4&&w<5&&t<=4&&w===Math.fround(w)&&floor(pack*32)%16>0);
      if(t===0){
        r.roots++;const [x,y,z]=m.p.slice(j*3,j*3+3);
        assert(Math.abs(z-bed(x,y)+.019)<.0001);
        if(D.depth(id,x,y)<.12)r.lagoon++;
      }
      if(t===4&&pack%1>=.5)r.tips++;
    }
    for(const growth of [0,1])for(let k=0;k<8;k++){
      r.phases++;
      const xyz=[];
      for(let j=i;j<i+3;j++){
        const q=flow(m.p[j*3],m.p[j*3+1],m.p[j*3+2],m.w[j],k*1.757,growth);
        xyz.push(q);sample(...q,i);
      }
      const a=xyz[0],b=xyz[1],c=xyz[2];
      const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2];
      if((v*z-w*y)**2+(w*x-u*z)**2+(u*y-v*x)**2<1e-18)r.folded++;
      for(let j=0;j<3;j++){
        const p=xyz[j],q=xyz[(j+1)%3];
        sample(.5*(p[0]+q[0]),.5*(p[1]+q[1]),.5*(p[2]+q[2]),.5*(p[3]+q[3]),i);
      }
      sample((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3,(a[3]+b[3]+c[3])/3,i);
    }
  }
  console.log(id,season,r.total,r.faces,r.hits,r.lagoon,+r.min.toFixed(3),+r.high.toFixed(3),r.folded);
  results.push(r);
}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(results,null,2));
for(const q of results){
  assert(q.roots>0&&q.roots===q.tips&&q.roots*8===q.faces&&q.total<=T.caps[q.id],q.id+' 拦腰截断');
  assert(q.rootGap<0&&!q.lagoon&&!q.folded&&!q.hits,JSON.stringify(q));
}
