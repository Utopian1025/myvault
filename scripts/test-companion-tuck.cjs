// node scripts/test-companion-tuck.cjs OUT [tiger,lion,snowleopard] [--report]
// 三种长尾猫科退到门廊再掉头。合成窄门故意令原地转身会撞，读取游戏实际 step 与提交的全身网格。
// 实际建筑与第一人称交给 test-companion-pat --watch --dense 以及 test-companion-clearance。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,ids='tiger,lion,snowleopard']=process.argv.slice(2);
assert(out);fs.mkdirSync(out,{recursive:true});
const {P,pet}=require('./companion-fixture.cjs')(),H=P.HOME_PETS;
const source=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replaceAll('\r\n','\n');
const start=source.indexOf('  function step(p, dt) {'),end=source.indexOf('  function gotoX(',start);
assert(start>0&&end>start);
const G={pets:[],S:1},fp={p:pet('cat'),q:{u:3.71,v:.05,lv:1,z:0}};
let width=1.173,startX=-.183,test=true;
const gap=(x,y)=>Math.max(startX-x,x-2.682,width-Math.abs(y));
const tip=(x,y)=>test&&gap(x,y)<.042;
const wall=(x,y)=>test&&gap(x,y)<.29;
const free=(x,y)=>gap(x,y)>.29;
const step=Function('PP','G','fp','roomFree','bodyHits','coatTip',[
  'const S=()=>({pet3d:true}),area=()=>({}),destId=()=>null,ipOf=p=>p.ip,companions=PP.HOME_PETS;',
  'const vox={m:1},meshes={main:{cpu:1}},clearWalk=(lv,a,b)=>roomFree(...b);',
  'const rotUV=(u,v)=>[u,v],mir=()=>false,CEN=[0,0],Zf=()=>0,scrU=(u,v)=>u-v,scrV=(u,v)=>u+v;',
  source.slice(start,end),'return step;'
].join('\n'))(P,G,fp,free,wall,tip);
const report={n:0,samples:0,points:0,rows:[],failures:[]};
function put(p){
  let vertices;
  const m={pick:0,m:[],capturePet:(t,v)=>{vertices=v.slice(0,t.P.length);return true;}};
  m.capturePet.eyelids=true;
  P.PET3DM.put(m,p,p.ip.u,p.ip.v,0,p._3dYaw,H.height(p));
  assert(vertices?.length>900);return vertices;
}
function passage(sp,hz,check){
  test=check;
  const p=pet(sp),d=4.971,dt=1/hz;
  Object.assign(p,{ip:{u:0,v:0,lv:1,z:0},gen:1,t:.631,jolt(){},_3dPrev:[0,0],_3dYaw:0,
    iw:{gen:1,i:0,d:0,t:0,pts:[{u:-d,v:0,lv:1}],pace:1,len:d}});
  fp.p.ip={...fp.q};G.pets=[fp.p,p];
  let min=10,body=10,rear=10,head=0,backed=0,hits=0,i=0,least,peak=0,foot=0,toe=0,previous;
  while(p.iw&&i++<hz*9){
    const w=p.iw,angle=p._3dYaw,x=p.ip.u,y=p.ip.v;
    p.t+=dt;step(p,dt);
    const turn=p._3dYaw-angle,back=w.aim?.back;
    backed=w.backed||0;
    peak=Math.max(peak,Math.abs(turn)*hz);
    p._3dPrev=[p.ip.u,p.ip.v];
    assert(Number.isFinite(p._3dYaw+p.t+p.ip.u+p.ip.v));
    if(p.iw&&i%Math.max(1,Math.floor(hz/20))!==0&&!turn)continue;
    const pts=put(p);
    let dmin=10,backX=0,g=10;
    const c=Math.cos(p._3dYaw),s=Math.sin(p._3dYaw);
    const compare=p._3dFold&&(!previous||Math.abs(turn)>.05&&i%3===0)?put({...p,_3dFold:null}):null;
    for(let j=0;j<pts.length;j+=3){
      const a=pts[j],b=pts[j+1],h=pts[j+2];
      dmin=Math.min(dmin,gap(a,b));
      g=Math.min(g,Math.hypot(a-fp.q.u,b-fp.q.v));
      const along=(a-p.ip.u)*c+(b-p.ip.v)*s;
      backX=Math.min(along,backX);
      if(compare&&along>.1)head=Math.max(head,Math.hypot(compare[j]-a,compare[j+1]-b,compare[j+2]-h));
      if(back&&previous?.length===pts.length&&Math.abs(turn)<.001&&h<.006&&previous[j+2]<.006){
        foot++;toe=Math.max(toe,Math.hypot(previous[j]-a,previous[j+1]-b));
      }
    }
    if(back)assert((p.ip.u-x)*c+(p.ip.v-y)*s<1e-6,'退步的脚下正向移动');
    if(dmin<min){min=dmin;least={i,u:p.ip.u,v:p.ip.v,yaw:p._3dYaw,backX};}
    if(Math.abs(turn)>.09)rear=Math.min(rear,-backX);
    body=Math.min(body,g);
    if(dmin<0)hits++;
    report.samples++;report.points+=pts.length/3;
    previous=pts;
  }
  const end=Math.hypot(p.ip.u+d,p.ip.v),row={sp,hz,check,hitFrames:hits,steps:i,end,min,least,head,body,backed,rear,peak,foot,toe};
  report.rows.push(row);report.n++;
  if(check?(hits||end>1e-5||backed<.22||head>.001||body<.62||peak>7.161||!foot):!hits)report.failures.push(row);
}
for(const sp of ids.split(',')){
  passage(sp,15,false);
  for(const hz of [15,30,60])passage(sp,hz,true);
}
fs.writeFileSync(path.join(out,'passage.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,rows:undefined,failures:report.failures.slice(0,2),nFail:report.failures.length}));
if(!process.argv.includes('--report'))assert(!report.failures.length);
