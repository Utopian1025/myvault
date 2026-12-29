// node --expose-gc scripts/test-depth-skyline.cjs OUT [meadow,canopy,fen] [--before=证据目录/前缀]
// 旁听正式天窗和岩肩的构造，复查顶板只剩薄边时的净厚与凹壁两边的挑出。
// 保留正常的高峰。高低差本身不能说明脚下有缝，通行须另外跑 profile 与 shoulder。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load}=require('./inspect-traveler.cjs')();
for(const id of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthAir','depthMap','depthWind','depthWalk'])load(id);
const folder=process.argv[2],keys=(process.argv[3]&&!process.argv[3].startsWith('-')?process.argv[3]:'meadow,canopy,fen').split(',');
const original=process.argv.find(x=>x.startsWith('--before='))?.slice(9);
const {hypot,abs,max}=Math,D=P.DEPTH_LAND;
const out={};if(folder)fs.mkdirSync(folder,{recursive:true});
function measure(key,file){
  const L=D.level(key),m=new P.g3.Mesh();
  const thin={samples:0,peak:0,skyline:0},ledges={count:0,points:0,worst:0};
  const join={near:0,clear:0,stone0:0,stone1:0,normal0:0,normal1:0};
  const listen={
    tint(q,w,blend,raw,n,c){
      if(blend<=.01){join.clear++;return;}
      if(blend<.91)return;
      const diff=(p,r)=>hypot(p[0]-r[0],p[1]-r[1],p[2]-r[2]);
      const unit=p=>p.map(x=>x/hypot(...p));
      join.near++;
      join.stone0+=diff(raw,c);
      join.stone1+=diff(q.col,c);
      join.normal0+=diff(unit(n),unit(w.n));
      join.normal1+=diff(unit(q.n),unit(w.n));
      assert(Number.isFinite(join.normal1+join.normal0+join.stone0+join.stone1));
    },
    skylight(p,q){
      const [x,y,z]=p.p,thickness=p.r,h=q[2]-z;
      if(key==='fen'||thickness>.35)return;
      assert(Number.isFinite(h)&&h>1e-5,'天窗翻到顶板下方');
      thin.samples++;
      const data={p:p.p,q,thickness,h};
      if(h>thin.peak){thin.peak=h;thin.case=data;}
      if(key==='meadow'&&hypot(x+56.06,y-107.34)<3.714)thin.skyline=max(thin.skyline,h);
    },
    shelf(base,rows,r,k){
      ledges.count++;
      const pt=(j,i)=>rows[j][i].pt;
      for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length-1;i++){
        const a=pt(j,i),b=pt(j,i+1),length=hypot(b[0]-a[0],b[1]-a[1]);
        const span=length/r;
        assert(Number.isFinite(span)&&span>1e-6);
        ledges.points++;
        if(span>ledges.worst){ledges.worst=span;ledges.edge={k,i,j,a,b,r};}
        if(key==='meadow'&&hypot(base[0]-99.8652,base[1]-65.313)<.2&&span>(ledges.p4?.span||0))
          ledges.p4={j,i,length,span,r,base};
      }
    }
  };
  for(const lib of ['depthRelief','depthAir']){
    let code=fs.readFileSync(file?file+'-'+lib+'.js':path.join(__dirname,'../renderer/js',lib+'.js'),'utf8');
    const [needle,insert]=lib==='depthAir'?['const foot={pt:base,n:normal(.36*ca','listen.shelf(base,rows,r,k);']:
      ['const B=lift(b),A=lift(a);','listen.skylight(a,A);listen.skylight(b,B);'];
    assert(code.includes(needle),'未挂载 '+lib);
    code=code.replace(needle,lib==='depthAir'?insert+needle:needle+insert);
    if(lib==='depthAir'&&!file){
      const tap='if(blend>.001){';
      const mix='q.n=normal(mix(q.n[0],w.n[0],f),mix(q.n[1],w.n[1],f),mix(q.n[2],w.n[2],f));';
      assert(code.includes(tap)&&code.includes(mix));
      code=code.replace(tap,'if(blend<=.001)listen.tint(q,w,blend);'+tap+'const raw=q.col,n0=q.n;')
        .replace(mix,mix+'listen.tint(q,w,blend,raw,n0,c);');
    }
    new Function('window','listen',code)({PP:P},listen);
  }
  P.DEPTH_ART.build(m,L);
  const limit=m.m.length;
  P.DEPTH_AIR.build(m,L);
  const result={key,thin,ledges,join,mesh:[limit/3,(m.m.length-limit)/3],supports:L.airData.supports.length};
  for(let i=limit*3;i<m.p.length;i+=3)assert(Number.isFinite(m.p[i]+m.p[i+1]+m.p[i+2]));
  return result;
}
for(const key of keys){
  const row=out[key]={};
  if(original){row.before=measure(key,original);global.gc?.();}
  row.after=measure(key);global.gc?.();
  const {thin,ledges,supports}=row.after;
  console.log(key,thin.samples,thin.peak,thin.skyline,ledges.count,ledges.worst,ledges.p4?.span,supports);
}
if(folder)fs.writeFileSync(path.join(folder,'rim.json'),JSON.stringify(out,null,2));
for(const {before,after} of Object.values(out)){
  assert(after.ledges.count>20&&after.ledges.points>1000);
  if(after.key==='meadow')assert(after.thin.samples>150&&after.thin.skyline>0,'谷口天窗探针数量不足');
  if(before)assert.equal(before.thin.samples,after.thin.samples,'旧切口丢失');
  assert(after.thin.peak<.5,'无支撑的高直边');
  assert(after.ledges.worst<1.211,'凹壁尖缘超出安全比例');
  const j=after.join;
  assert(j.near>300&&j.clear>100,'交界与露岩样点不全');
  assert(j.stone1<.29*j.stone0&&j.normal1<.54*j.normal0,'岩唇内侧与母岩交界太硬');
  if(before)assert.equal(before.supports,after.supports,'岩架实际支承数变化');
  if(after.key==='meadow'){
    assert(after.ledges.p4&&after.ledges.p4.span<1.25,'泉边侧壁横跨空处');
    if(before)assert(before.thin.skyline>4.1&&before.ledges.p4.span>1.7,'旧版两处缺陷未复现');
  }
}
