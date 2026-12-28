// node scripts/test-harbour-verges.cjs [记录目录] [旧版 metroTerrain.js]
// 单独取得真正提交的路沿石网格，检查路口净宽、端面和三角坡地上各个截面是否落地。
'use strict';
require('node:os').setPriority(16);
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const now=path.resolve(__dirname,'../renderer/js/metroTerrain.js');
const {min,max,abs,hypot}=Math;
const r=v=>Math.round(v*1e4)/1e4;
const mix=(a,b,t=.5)=>a.map((x,i)=>x+(b[i]-x)*t);
const close=(a,b)=>hypot(...a.map((x,i)=>x-b[i]))<1e-5;
function inspect(file){
  const context=vm.createContext({window:{},console});
  const P=require('./load-landscapes.cjs')(context);
  const src=fs.readFileSync(file,'utf8').replace('  PP.COVE={','  PP.COVE={edges,nearest,');
  vm.runInContext(src,context,{filename:file});
  const {edges,nearest,floor}=P.COVE,materials=P.g3.MAT,stones=[];
  edges({quad(a,b,c,d,t,m){
    const q=[a,b,c,d];
    if(m===materials.plaster)stones.push({top:q,sides:[]});
    else stones.at(-1).sides.push(q);
  }});
  const rows=stones.map(({top,sides})=>{
    const mid=mix(mix(top[0],top[2]),mix(top[1],top[3])),near=nearest(...mid);
    let exposed=-Infinity,rise=-Infinity,sink=Infinity,open=0,ground=Infinity,clearance=Infinity;
    for(let i=0;i<4;i++){
      const a=top[i],b=top[(i+1)%4];
      const direct=sides.find(q=>close(q[0],a)&&close(q[1],b));
      const rev=sides.find(q=>close(q[0],b)&&close(q[1],a));
      const side=direct||(rev&&[rev[1],rev[0],rev[3],rev[2]]);
      if(!side)open++;
      for(let j=0;j<=8;j++){
        const v=j/8,q=mix(a,b,v),h=q[2]-floor(...q),n=nearest(...q);
        rise=max(rise,h);sink=min(sink,h);clearance=min(clearance,n.d-n.w);
        if(side){
          const foot=mix(side[3],side[2],v);
          exposed=max(exposed,foot[2]-floor(...foot));ground=min(ground,floor(...foot)-foot[2]);
        }
      }
    }
    const normal=(top[1][0]-top[0][0])*(top[2][1]-top[0][1])-(top[1][1]-top[0][1])*(top[2][0]-top[0][0]);
    return {normal:r(normal),center:mid.map(r),road:near.k,gap:r(near.d-near.w),clearance:r(clearance),rise:r(rise),sink:r(sink),
      exposed:r(exposed),ground:r(ground),open,faces:2+2*sides.length};
  });
  const gull=rows.filter(({center:[x,y]})=>x>28.4&&x<33.5&&y>29.8&&y<34.3);
  // 石条是凸四边形。外轮廓互不压叠，避免断续路肩在斜坡和转角连成双层。
  let overlap=0;
  const apart=(p,q)=>p.some((v,i)=>{
    const u=p[(i+1)%4],x=v[1]-u[1],y=u[0]-v[0],dot=a=>x*a[0]+y*a[1];
    return max(...p.map(dot))<min(...q.map(dot))||min(...p.map(dot))>max(...q.map(dot));
  });
  for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){
    const [u,v]=rows[i].center,[x,y]=rows[j].center;
    if((u-x)**2+(v-y)**2>2.56)continue;
    const p=stones[i].top,q=stones[j].top;
    if(!apart(p,q)&&!apart(q,p))overlap++;
  }
  return {rows,gull,summary:{overlap,reversed:rows.filter(q=>q.normal<0).length,stones:rows.length,triangles:rows.reduce((a,b)=>a+b.faces,0),gull:gull.length,
    center:min(...rows.map(q=>q.gap)),clearance:min(...rows.map(q=>q.clearance)),rise:max(...rows.map(q=>q.rise)),
    open:rows.reduce((a,q)=>a+q.open,0),exposed:max(...rows.map(q=>q.exposed)),over:rows.filter(q=>q.exposed>=0).length,
    middle:rows.filter(q=>q.gap<-.065).length}};
}
const result={after:inspect(now)};
if(process.argv[3])result.before=inspect(path.resolve(process.argv[3]));
if(process.argv[2]){
  const dir=path.resolve(process.argv[2]);
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'verges.json'),JSON.stringify(result,null,2));
}
console.log(JSON.stringify({before:result.before?.summary,after:result.after.summary}));
const s=result.after.summary;
assert(s.stones>180&&s.triangles<=3288,'路沿数量或预算异常');
assert(!s.overlap&&!s.reversed,'石条互相压叠或表面法线向下');
assert(!s.open&&s.exposed<0,'路沿有悬空底边或端面开口');
assert(s.center>=-.065&&s.clearance>=-.288,'路口留有侵入道路的石片');
