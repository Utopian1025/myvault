// node scripts/test-harbour-framing.cjs <test-harbour-views 的 rooms/views.json> [记录目录] [旧版 metro3d.js]
// 使用角色的实际眼点和肩镜坐标，在默认垂直视场中投影各位掌柜的头发、帽冠和面部。
// 只量画面边界，不代替实拍、遮挡或交互命中检查。
'use strict';
require('node:os').setPriority(16);
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {load}=require('./test-vellora-portrait-detail.cjs');
const base=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
assert.equal(base.issues.length,0,'请先取得有效的柜前测量');
const H=2.83/1.155,f=1/Math.tan(39*Math.PI/180),modes=['first','third','high'];
const round=x=>Math.round(x*10000)/10000;
function inspect(file){
  const {draw,PP}=load(file),M=PP.METRO3D,summary=[],issues=[];
  const samples=Array.from({length:25},(_,j)=>19.615+j*.423);
  for(const [i,s] of M.sites.entries()){
    const [u,v,z]=s.pt(0,i===2?-1.999:i===4?-2.052:-2.158,0),yaw=Math.atan2(s.dy,s.dx);
    const player={u:s.stand[0],v:s.stand[1],z:s.z};
    const shown=base.rows.filter(q=>q.id===s.id);
    assert.equal(shown.length,base.species.length,s.id+' 缺少真实站位');
    const heads=samples.map(t=>{
      const {rig}=draw(i,t,{u,v,z,yaw},{player,remote:false});
      return {t,p:rig.P.slice(rig.ranges.head.from,rig.ranges.head.to)};
    });
    const aim=M.shopFocus(s);
    for(const mode of modes){
      let worst=null,out=0;
      for(const q of shown){
        const [x,y,h]=s.pt(...q.angles.find(k=>k.mode===mode).eye);
        const dx=aim[0]-x,dy=aim[1]-y,d=Math.hypot(dx,dy);
        const c=dx/d,a=dy/d,pitch=Math.atan2(aim[2]-h,d*H),p=Math.sin(pitch),b=Math.cos(pitch);
        for(const {t,p:pts} of heads){
          let top=-Infinity;
          for(let j=0;j<pts.length;j+=3){
            const forward=(pts[j]-x)*c+(pts[j+1]-y)*a,up=(pts[j+2]-h)/H;
            const depth=forward*b+up*p;
            top=Math.max(top,(up*b-forward*p)*f/depth);
          }
          const margin=(1-top)*.5;
          if(margin<0)out++;
          if(!worst||margin<worst.margin)worst={hero:q.hero,t,margin};
        }
      }
      const row={id:s.id,mode,n:shown.length*samples.length,out,hero:worst.hero,t:round(worst.t),top:round(worst.margin),px610:round(610*worst.margin)};
      summary.push(row);if(out)issues.push(row);
    }
  }
  return {species:base.species.length,samples:samples.length,projections:summary.reduce((n,q)=>n+q.n,0),summary,issues};
}
const result={after:inspect()};
if(process.argv[4])result.before=inspect(path.resolve(process.argv[4]));
if(process.argv[3]){
  fs.mkdirSync(process.argv[3],{recursive:true});
  fs.writeFileSync(path.join(process.argv[3],'framing.json'),JSON.stringify(result,null,2));
}
console.log(JSON.stringify({total:result.after.projections,before:result.before?.issues,after:result.after.issues}));
assert.equal(result.after.issues.length,0,'默认视角有掌柜顶部出画');
