// node scripts/test-room-ink.cjs。家具四向转动，二十个印刷球瓣、两片半球和编织边不因换视角开裂。
'use strict';
const assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
load('js/dio');load('js/globe');
const {FURN:F,g3}=P;
const M=g3.MAT,style=w=>24+Math.floor((-w-458752)/65536);
const fold=q=>Array.from(q,x=>Math.abs(x)<1e-6?0:+x.toFixed(6)).join();
const list=[];
for(const size of [1,.8])for(let r=0;r<4;r++){
  for(const f of ['globe','rug','rug0','library']){
    const m=new g3.Mesh(),it={f,r,u:37,v:33.5,room:'library',lv:2};
    if(f==='library')F.fixed.woolRug(new F.TM(m,37,33,0,14),2.4,.037);
    else F.build(m,[it],{S:size,zOf:()=>14});
    assert(m.p.every(Number.isFinite)&&m.w.every(Number.isFinite)&&m.n.every(Number.isFinite));
    const keys=new Map(),sides=new Map(),verts=new Map();
    let faces=0;
    for(let i=0;i<m.w.length;i+=3){
      if(m.w[i]>-458752)continue;
      const layer=style(m.w[i]),pts=[],uv=[];
      keys.set(layer,1+(keys.get(layer)||0));
      for(let j=i;j<i+3;j++){
        assert.equal(m.m[j]%32,M.cloth);
        if(f!=='library')assert.equal(Math.floor(m.m[j]/32),F.PICK0);
        assert.equal(layer,style(m.w[j]));
        assert(Number.isInteger(m.w[j])&&m.w[j]>-786432);
        const coord=(-m.w[j]-458752)%65536;
        const x=coord%256,y=coord>>8;
        uv.push([x,y]);
        const p=m.p.slice(3*j,3*j+3);
        const point=fold(p);
        pts.push(point);
        if(f==='globe'){
          assert(x>=2&&x<=254&&y>=2&&y<=254);
          const k=point;
          const global=(x-2+(layer-25)*252)%504;
          if(verts.has(k)&&y!==254&&y!==2){
            assert.equal(verts.get(k)[0],global,'纸瓣经度缝');
            assert.equal(verts.get(k)[1],y,'纸瓣纬度缝');
          }else verts.set(k,[global,y]);
        }
      }
      for(let j=0;j<3;j++){
        const key=[pts[j],pts[(j+1)%3]].sort().join(' ');
        sides.set(key,(sides.get(key)||0)+1);
      }
      const [a,b,c]=uv;
      const area=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
      assert(f==='globe'?area<0:area>0,'印刷面有折回或零面积');
      assert.equal(new Set(pts).size,3);
      faces++;
    }
    if(f==='globe'){
      assert.deepEqual([...keys],[[25,1512],[26,1512]]);
      assert.equal(verts.size,56*27+2);
      for(const n of sides.values())assert.equal(n,2,'球壳有开口');
    }else{
      assert.deepEqual([...keys],[[f==='rug'?28:27,48]]);
      assert.equal([...sides.values()].filter(n=>n===1).length,48,'每块毯只有一个向下折的外沿');
    }
    list.push({f,r,size,faces});
  }
}
// 两个同类摆件、玩法内连续按下、减动、重新排序和收回。
const a={f:'globe'},b={f:'globe'},sp={f:'rug'};
const order=[a,sp,...Array.from({length:125},()=>({f:'lamp'})),b];
assert.equal(F.flickGlobe(sp,1,false,0),false);
assert(F.flickGlobe(a,1,false,0)&&F.flickGlobe(b,-1,false,0));
let last=0;
for(let t=0;t<=3550;t+=10){
  const turns=F.paperAngles(order,t);
  assert(turns[0]>=last&&turns[0]-last<.004,'球面倒退或跳帧');
  assert(Math.abs(turns[0]+turns[127])<1e-6);
  assert(turns.subarray(1,127).every(x=>x===0));
  last=turns[0];
}
assert(!F.deskTurn(a,3600).moving);
F.flickGlobe(a,1,false,4100);
const held=F.deskTurn(a,4780);
F.flickGlobe(a,1,false,4780);
assert.equal(F.deskTurn(a,6200).angle,held.angle);
F.flickGlobe(b,1,true,6200);
assert(!F.deskTurn(b,6200).moving);
const angle=F.paperAngles(order,6200)[0];
assert.equal(F.paperAngles([sp,a],6200)[1],angle);
assert(F.paperAngles([],6200).every(x=>x===0));
console.log({items:list.length,triangles:list.reduce((n,b)=>n+b.faces,0),frames:356,ok:true});
