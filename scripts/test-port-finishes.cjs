// node scripts/test-port-finishes.cjs [输出目录] [季节] [同名旧脚本快照目录]
// 按实际渲染三角形统计金属和灯面。晨光、谷物、食物、皮肤等不按颜色筛选。
// 面积是等比空间面积；近景逐站的量绝不加进常驻网格，重叠镜头只取同类最大占屏候选。
// 用于辨认大块可疑材料的坐标，保留与否还须逐处和实拍对读。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
os.setPriority(8);
const ctx=vm.createContext({window:{},performance,console,Date});
const P=require('./load-landscapes.cjs')(ctx),G=P.g3,M=G.MAT;
const [out,season='summer',source]=process.argv.slice(2);
const src=f=>fs.readFileSync(path.join(source||path.join(__dirname,'../renderer/js'),f+'.js'),'utf8');
const load=f=>vm.runInContext(src(f),ctx,{filename:f+'.js'});
if(source)for(const f of ['metroShell','coveHouses','craftyards','metro3d','harbor3d'])load(f);
load('coveRooms');
const C=P.METRO3D,Q=P.QUARTER,options={season,snow:season==='winter',phase:'day',t:2.18};
const K=1.155/2.83,mm=M.metal,emit=M.glow;
assert(Number.isInteger(mm)&&Number.isInteger(emit));
const byArea=(a,b)=>b.area-a.area;
const hex=channels=>'#'+channels.map(v=>Math.min(255,Math.max(0,v)).toString(16).padStart(2,'0')).join('');
const report={season,source:source?'archive':'active',metal:mm,glow:emit,main:{},close:[],repeated:[]};
const seen=new Map();
function inspect(m,name,main){
  assert.equal(m.p.length%9,0);assert.equal(m.c.length,m.p.length);assert.equal(m.m.length*3,m.p.length);
  const {p,c}=m,groups=new Map(),totals={metal:0,warm:0,glow:0};
  for(let i=0;i<p.length;i+=9){
    const mark=m.m[i/3],mat=mark&31;if(mat!==mm&&mat!==emit)continue;
    const u=p[i+3]-p[i],v=p[i+4]-p[i+1],w=K*(p[i+5]-p[i+2]);
    const x=p[i+6]-p[i],y=p[i+7]-p[i+1],z=K*(p[i+8]-p[i+2]);
    const area=.5*Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x);
    const [r,g,b]=[0,1,2].map(j=>Math.round(85*(c[i+j]+c[i+3+j]+c[i+6+j])));
    assert(Number.isFinite(area+r+g+b));
    if(area<1e-9)continue;
    const hue=hex([r,g,b]),category=mat===emit?'glow':'metal',pk=mark>>5;
    const warm=mat===mm&&r>=145&&g>=102&&r>1.09*g&&g>b+14&&r-b>36;
    totals[category]+=area;
    if(warm)totals.warm+=area;
    const id=[category,hue,pk].join('/');
    if(!groups.has(id))groups.set(id,{pk,hue,category,warm,count:0,area:0,largest:0,point:[]});
    const t=groups.get(id);t.area+=area;t.count++;
    if(t.largest<area){t.largest=area;t.point=[0,1,2].map(j=>(p[i+j]+p[i+3+j]+p[i+6+j])/3);}
  }
  if(!main)for(const [id,a]of groups)if(!seen.has(id)||seen.get(id).area<a.area)seen.set(id,{name,...a});
  const list=[...groups.values()].sort(byArea);
  const subset=(f,n)=>list.filter(f).slice(0,n);
  return {name,faces:p.length/9,totals,metals:subset(t=>t.category==='metal',main?108:6),warm:subset(t=>t.warm,main?90:6),glow:subset(t=>t.category==='glow',main?24:3)};
}
report.main=inspect(P.DEST.build('metro',options),'metro',true);
assert(report.main.faces<220000,'静态超限 '+report.main.faces);
assert(report.main.metals.some(t=>t.pk===7421),'常驻缺少贝雕');
for(const s of [...C.sites,...Q.homes,...C.extras.filter(s=>['shell','ferry'].includes(s.id))]){
  const [u,v]=s.stand||[s.cx,s.cy],z=s.z??C.floor(u,v),m=new G.Mesh();
  assert(Number.isFinite(u+v+z));C.dyn(m,{...options,player:{u,v,z}});
  report.close.push(inspect(m,s.id,false));
}
report.repeated=[...seen.values()].filter(a=>a.warm).sort(byArea).slice(0,80);
assert(report.close.length>=8);assert(report.repeated.length||report.close.some(a=>a.totals.metal>0));
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'finishes.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(5):v,2));}
console.log({season,faces:report.main.faces,spots:report.close.length,staticWarm:+report.main.totals.warm.toFixed(3),staticMetal:+report.main.totals.metal.toFixed(3),nearPeak:+Math.max(...report.close.map(m=>m.totals.warm)).toFixed(3)});
