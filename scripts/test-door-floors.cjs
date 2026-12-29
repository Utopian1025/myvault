// 取实际铺板器和环廊的向上三角形。狭缝内外都用同一条垂线，不能露底或抢深度。
'use strict';
const assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
load('js/fort',s=>s.replace('  PP.FORT = {','  PP.FORT = {galleryTread,layFloor,WT,TC,GAL,roomPalette,'));
const {FORT:F,g3}=P;
const summary={samples:0,overlap:0,gaps:0,rims:0,detailed:0,cases:[]};
function samples(m,lv,c,s,edge,out){
  const z=F.Z[lv],p=m.p,move=(i,axis)=>{
    const x=p[i]-F.TC[0],y=p[i+1]-F.TC[1];
    return axis?(-s*x+c*y+.91)*100:(c*x+s*y-edge+1.061)*125;
  };
  for(let i=0;i<p.length;i+=9){
    if(p[i+2]!==z||p[i+5]!==z||p[i+8]!==z)continue;
    const ax=move(i),ay=move(i,1),bx=move(i+3),by=move(i+3,1),cx=move(i+6),cy=move(i+6,1);
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(216,Math.floor(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(182,Math.floor(Math.max(ay,by,cy)));
    if(x1<x0||y1<y0)continue;
    const u=bx-ax,v=by-ay,w=cx-ax,h=cy-ay,det=u*h-v*w;
    if(Math.abs(det)<1e-8)continue;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const a=((x-ax)*h-(y-ay)*w)/det,b=((y-ay)*u-(x-ax)*v)/det;
      if(a>=-1e-7&&b>=-1e-7&&a+b<=1.0000001)out[y*217+x]=1;
    }
  }
}
// 检查真实一层石基的全部门洞和相邻墙脚，不能靠删光石基通过。
load('js/highFrame',s=>s.replace('P.HIGHFRAME={','P.HIGHFRAME={tower,'));
const strips={};
summary.doors=summary.endstones=summary.blocks=0;
for(const r of Object.values(F.RM)){
  if(!r.pod||!r.c||r.noShell||r.lv<1)continue;
  const {n,step}=F.wallProfile(r),[x,y,R]=r.c,lv=r.lv,edge=F.GAL[lv],a=r.deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const outline=Array.from({length:n},(_,i)=>[x+Math.cos(i*step)*(R+F.WT/2),y+Math.sin(i*step)*(R+F.WT/2)]);
  if(lv===1){
    const rock=new g3.Mesh();
    P.HIGHFRAME.tower(rock,F,r,{});
    const cells=F.wallProfile(r).cells;
    summary.doors+=cells.filter(g=>g.door).length;
    const p=rock.p;
    for(let i=0;i<p.length;i+=9){
      if(Math.max(p[i+2],p[i+5],p[i+8])<=0)continue;
      const mx=(p[i]+p[i+3]+p[i+6])/3,my=(p[i+1]+p[i+4]+p[i+7])/3;
      const j=Math.floor(Math.atan2(my-y,mx-x)/step+n)%n;
      if(cells[j].door)summary.blocks++;
      else summary.endstones++;
    }
  }
  const ring=new Uint8Array(217*183),tiles=new Uint8Array(ring.length),studio=new Uint8Array(ring.length);
  const m=new g3.Mesh(),full=new g3.Mesh();
  if(!strips[lv]){
    strips[lv]=new g3.Mesh();F.galleryTread(strips[lv],lv,false);
  }
  const pal=F.roomPalette(r,{});
  F.layFloor(m,r,F.Z[lv],outline,pal,true);
  F.layFloor(full,r,F.Z[lv],outline,pal,false);
  samples(strips[lv],lv,c,s,edge,ring);samples(m,lv,c,s,edge,tiles);samples(full,lv,c,s,edge,studio);
  let overlap=0,gaps=0,behind=0,remnants=0;
  for(let i=0;i<ring.length;i++){
    if(tiles[i]&&ring[i])overlap++;
    if(!ring[i]&&!tiles[i])gaps++;
    if(studio[i]&&ring[i])behind++;
    if(tiles[i]&&!studio[i])remnants++;
  }
  const row={room:r.id,lv,overlap,gaps,behind,remnants,extra:(m.p.length-full.p.length)/9};
  summary.cases.push(row);summary.samples+=ring.length;
  summary.overlap+=overlap;summary.gaps+=gaps;summary.rims+=remnants;summary.detailed+=behind;
}
// 井口是留空的。只有每层的平台与环廊内缘相接，垂线要恰好取到一块水平木面。
const stair=new g3.Mesh();
P.RAVINE_ART.switchback(stair,{snow:false},{RAMPS:F.RAMPS,Z:F.Z});
summary.landings=[];
for(const lv of [1,2,3]){
  const edge=F.RAMPS[0].edge,a=lv*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
  const outer=new Uint8Array(217*183),pad=new Uint8Array(outer.length);
  samples(strips[lv],lv,c,s,edge,outer);samples(stair,lv,c,s,edge,pad);
  let gaps=0,overlap=0;
  for(let i=0;i<outer.length;i++){
    if(!pad[i]&&!outer[i])gaps++;
    if(pad[i]&&outer[i])overlap++;
  }
  summary.landings.push({lv,gaps,overlap,samples:outer.length});
}
console.log(JSON.stringify(summary));
assert(summary.landings.every(v=>!v.gaps&&!v.overlap),'平台落地');

assert.equal(summary.cases.length,13);
assert(summary.doors>15&&summary.endstones>100);
assert.equal(summary.blocks,0,'门洞有凸起的外墙石脚');
assert.equal(summary.gaps,0,'过门处露底');
assert.equal(summary.overlap,0,'同高双层地面');
assert.equal(summary.rims,0,'室内地面越过原外墙');
assert(summary.cases.every(c=>c.behind>1000),'布置单间时也裁了室内地板');
