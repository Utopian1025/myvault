'use strict';
// 本测试能找到色彩数据接口坏掉的纯黑地板、遗漏季节着色、贴图层级串用。
// 主观取色仍看 test-waypoints 的同机位图，不把饱和度越低当作成绩。
const assert=require('node:assert/strict');
const {context}=require('./isolated-castle.cjs')();
const P=require('./load-landscapes.cjs')(context),D=P.DEST,F=P.COUNTRY3D,G=P.g3;
const land=new Set(),ids=['farm','garden','orchard','pasture','coffee'];
const fmt=c=>c.map(n=>Math.round(n*255)).join(' ');
const luma=([r,g,b])=>.2126*r+.7152*g+.0722*b;
for(const id of ids){
  const cycle=[],z=D.surfZ(id,24,38);
  for(const season of ['spring','summer','autumn','winter']){
    const snow=season==='winter'&&id!=='coffee',m=D.build(id,{season,snow});
    const set=new Set();
    for(let i=0;i<20;i++){
      const v=F.groundPaint(id,24,37+i*.1,z,i/20,id==='coffee'?'summer':season,snow);
      const s=F.pathPaint(id,i/20,2);
      for(const c of [v,s]){
        assert.match(c,/^#[0-9a-f]{6}$/,id+' 田地模块应交还 #rrggbb');
        assert(luma(G.hex(c))>.19);
      }
      set.add(v);
    }
    assert(set.size>4,id+' 地形应有明暗');
    const mid=[];
    for(let i=0;i<m.p.length;i+=9){
      const mat=m.m[i/3];
      if(mat!==(snow?G.MAT.snow:G.MAT.grass))continue;
      const x=m.p[i],y=m.p[i+1];
      if(!Number.isInteger(x)||!Number.isInteger(y)||x<11||x>36||y<14||y>41)continue;
      if(Math.abs(m.p[i+2]-D.surfZ(id,x,y))>.015)continue;
      const c=m.c.slice(i,i+3),l=luma(c);
      assert(c.every(v=>Number.isFinite(v)&&v>=0&&v<=1),id+' 无效色 '+c);
      assert(l>.105&&l<.99,id+' 地表异常 '+[x,y,c]);
      mid.push(c);
    }
    assert(mid.length>250,id+' 未读到真实地形 '+mid.length);
    const avg=mid.reduce((a,c)=>a.map((v,i)=>v+c[i]/mid.length),[0,0,0]);
    const lum=mid.map(luma).sort((a,b)=>a-b),at=q=>Math.round(lum[Math.floor(q*lum.length)]*255);
    assert(at(.95)-at(.05)>10,id+' 地表颜色过于单一');
    if(snow)assert(avg[2]>avg[0]);
    if(season==='spring'){
      land.add(fmt(avg));
      assert(avg[1]>avg[0]&&avg[1]>avg[2],id+' 春季底色应以草木为主');
    }
    console.log(id,season,mid.length,fmt(avg),at(.05),at(.5),at(.95));
    cycle.push(fmt(avg));
  }
  if(id!=='coffee')assert(new Set(cycle).size>=3,id+' 没有反映落叶与积雪');
}
assert.equal(land.size,5,'五处空间的草木应体现本地差异');
console.log('五处田园二十组实景地色校验通过');
