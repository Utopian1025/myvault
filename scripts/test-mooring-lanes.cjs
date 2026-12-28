// node scripts/test-mooring-lanes.cjs 报告.json [all|home,forest,…] [--before]
// 实地生成城堡与各岛的体素。移动调用正式 fpMove，不把灯柱当作已经烘进主岛的地形。
// --before 暂时撤掉独立码头碰撞，证明横移路线确能经过实物。不会读取玩家档案。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const [out,where='all']=process.argv.slice(2),before=process.argv.includes('--before');
const home=require('./isolated-castle.cjs')();
for(const rel of ['js/coffee3d','js/atelier','art/meshes/castleSouvenirs','art/meshes/castleThermoscope','art/meshes/trailLights'])home.load(rel);
const lands=vm.createContext({window:{},Math,performance,console,Date});
const open={context:lands,P:require('./load-landscapes.cjs')(lands)};
const read=n=>fs.readFileSync(path.join(__dirname,'../renderer/js',n+'.js'),'utf8').replaceAll('\r\n','\n');
const engine=read('island');
const code=k=>{
  const at=engine.indexOf('  function '+k+'('),end=engine.indexOf('\n  }',at);
  assert(at>=0&&end>at,k);return engine.slice(at,end+4);
};
const decl=k=>engine.match(new RegExp('  const '+k+' = [^\\n]+'))[0];
for(const env of [home,open]){
  const {context,P}=env;
  for(const name of ['airways','skiff3d','mooring'])vm.runInContext(read(name),context,{filename:name});
  if(before)P.MOORING=null;
  env.test=vm.runInContext(`(()=>{
    const PP=window.PP,g3=PP.g3,F=PP.FORT,area=()=>F?.AREA,lvAt=()=>1,stepAt=()=>STEP;
    const routeVox=null,entersBasket=()=>false,destId=()=>V.dest,voxels=()=>V;
    let V,fp;
    ${['VX','BODYC','PH'].map(decl).join('\n')}
    const bodyNow=BODYH;
    ${['voxStart','fillVox','surf','blocked','cliffFace','fpStepTo','fpMove'].map(code).join('\n')}
    return {load(m,id){const g=voxStart(m,id);fillVox(g,null);V=g.V;},
      blocked,surf,move:fpMove,put(q){fp={q,air:false,swim:false};return fp;}};
  })()`,context);
}
const {hypot,abs,sin,cos,min,max}=Math,report={before,stations:[],trapped:[],failed:[],legacy:0,inside:0};
const ids=where==='all'?home.P.AIRWAYS.all.map(x=>x.key):where.split(',');
const ground={season:'summer',snow:false,furn:home.econ.layout,focus:null,cut:null,pots:[],eco:null,tripping:false,pinkBed:false};
for(const key of ids){
  const here=key==='home',{P,test}=here?home:open;
  const s=P.AIRWAYS.get(key),b=s.berth,vx=cos(b.out),vy=sin(b.out);
  const m=here?P.FORT.build(ground):P.DEST.build(s.id,ground);
  test.load(m,s.id);
  const lamp=s.ensign%2?1:-1,row={key,paths:[],walk:null,escape:0};
  const pos=(a,t)=>({u:b.u+vy*a+vx*t,v:b.v-vx*a+vy*t,z:b.z,lv:1});
  const face=(a,t,z=b.z)=>{const q=pos(a,t);return test.blocked(q.u,q.v,z);};
  // 正式模型中柱心在横担中心线。包括高柱、两根铜帽柱和号旗下的斜支架。
  const K=P.AIRWAYS.K,front=.18/K;
  const poles=[-2.178/K,2.178/K,3.511/K*lamp];
  const d=(q,p)=>hypot(q.u-p.u,q.v-p.v);
  if(face(0,0))report.failed.push({key,reason:'岸站被封'});
  // 插桩夹在两人间时，部位以角色实际朝向为准。先从中央平走，随后从岸内斜向靠近。
  for(const a of poles){
    const pole=pos(a,front),stand=test.surf(pole.u,pole.v,b.z+1.05);
    const legal=Number.isFinite(stand.z)&&abs(stand.z-b.z)<1.1;
    const stop=legal&&test.blocked(pole.u,pole.v,stand.z);
    if(legal&&!stop)report.inside++;
    const path={a,legal,stop,approaches:[]};row.paths.push(path);
    for(const [sx,sy] of [[0,0],[0,-.64],[a,-.95]]){
      const q=pos(sx,sy),bottom=test.surf(q.u,q.v,b.z+1.17);
      if(!Number.isFinite(bottom.z)||abs(bottom.z-b.z)>1.2||test.blocked(q.u,q.v,bottom.z))continue;
      q.z=bottom.z;
      const f=test.put(q),x=pole.u-q.u,y=pole.v-q.v,n=Math.ceil(hypot(x,y)/.048);
      let nearest=Infinity;
      for(let i=0;i<n&&!f.air;i++){
        test.move(x/n,y/n);
        nearest=min(nearest,d(q,pole));
      }
      path.approaches.push(nearest);
      if(nearest<.26)report.legacy++;
      if(!before&&nearest<.277&&!f.air)report.failed.push({key,a,sx,sy,nearest});
    }
    if(!before&&legal&&stop){
      // 模拟旧坐标已挤进柱子里，任何一个朝外方向都要能脱身。
      let free=false;
      for(let j=0;j<24&&!free;j++){
        const q={...pole,z:stand.z},f=test.put(q);
        for(let i=0;i<22&&!f.air;i++){
          test.move(.053*cos(j*Math.PI/12),.053*sin(j*Math.PI/12));
          if(!test.blocked(q.u,q.v,q.z)&&!f.air&&d(q,pole)>.39){free=true;break;}
        }
      }
      if(free)row.escape++;else report.trapped.push({key,a});
    }
  }
  const q=pos(0,0),f=test.put(q);
  for(let j=0;j<16&&!f.air;j++)test.move(-.048*vx,-.048*vy);
  row.walk=d(q,b);
  if(row.walk<.681||f.air)report.failed.push({key,walk:row.walk,air:f.air});
  report.stations.push(row);console.log(key,row.paths.map(a=>a.approaches.map(x=>x.toFixed(3))),row.walk,row.escape);
  if(out){fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));}
}
console.log('可站入柱中',report.inside,'近距离穿入',report.legacy,'卡住',report.trapped,'其他失败',report.failed);
if(before)assert(report.legacy,'未复现');
else assert(!report.legacy&&!report.inside&&!report.failed.length&&!report.trapped.length,'码头横移异常');
