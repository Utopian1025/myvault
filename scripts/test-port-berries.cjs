// node scripts/test-port-berries.cjs OUT [season,...] [oldWildlands.js]
// 实树、作物交界有冬青果。验三维比例、枝梗与果蒂相接及风动连续性，另用 test-port-yard-walk --berries 验外观。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const [out,seasons='spring,summer,autumn,winter',old]=process.argv.slice(2);
const ctx=vm.createContext({window:{},console,performance}),P=require('./load-landscapes.cjs')(ctx),K=2.83/1.155;
const dst=old||path.resolve(__dirname,'../renderer/js/wildlands3d.js');
let source=fs.readFileSync(dst,'utf8');
const report={before:!!old,rows:[],issues:[]};
function wrap(fn,name){
  const decl='  function '+fn+'(';
  assert(source.includes(decl));
  source=source.replace(decl,'  function '+fn+'(...args){const m=args[0],first=m.p.length/9;'+
    ' const r=original_'+fn+'(...args);PP.'+name+'.push({first,last:m.p.length/9,seed:args[3],p:args[1],probe:m.p.slice(9*first,9*first+9)});return r}\n  function original_'+fn+'(');
}
wrap('berryBush','shrubs');
if(!old)wrap('drupe','fruits');
vm.runInContext(source,ctx,{filename:'berry-twigs'});
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
for(const season of seasons.split(',')){
  P.shrubs=[];P.fruits=[];
  const snow=season==='winter',m=P.DEST.build('forest',{season,snow,snowy:snow,finishes:{},deco:[],furn:[]});
  const row={season,faces:m.p.length/9,shrubs:P.shrubs.length,fruit:P.fruits.length,detail:0,readings:[]};
  report.rows.push(row);
  function check(ok,kind,more){if(!ok&&!report.issues.some(i=>i.season===season&&i.kind===kind))report.issues.push({season,kind,more});}
  row.detail=P.shrubs.reduce((n,b)=>n+b.last-b.first,0);
  // 247k 是港镇负责的四处田地预留量；森林预算见 test-forest-contact 与 test-destinations。
  row.margin247=247000-row.faces;
  check(row.faces<250000,'森林总面数',row.faces);
  if(old)continue;
  check(row.fruit===(season==='spring'?0:3*row.shrubs),'挂果数',row.fruit);
  if(snow)check(row.fruit>0,'冬季丢失朱果',row.shrubs);
  for(const shrub of P.shrubs){
    const fruits=P.fruits.filter(f=>f.first>=shrub.first&&f.last<=shrub.last),all=[];
    for(const f of fruits){
      const verts=[],axes=[[],[],[]],colors=new Set(),skinned=new Set();
      // 以果壳开始处切开枝梗。每个点与干湿混色均取实际网格。
      // 地形在灌木后剔除埋在土下的石片，不能沿用旧下标。
      let at=f.first;
      while(at>=0&&!f.probe.every((v,i)=>m.p[at*9+i]===v))at--;
      assert(at>=0,'装配后找不到果梗');
      const end=at+f.last-f.first,body=at+(snow?12:6);
      for(let i=body*3;i<end*3;i++){
        const pt=m.p.slice(3*i,3*i+3);verts.push(pt);
        for(let j=0;j<3;j++)axes[j].push(pt[j]);
        colors.add(m.c.slice(3*i,3*i+3).map(n=>Math.round(n*255)).join(','));
        skinned.add(m.w[i]);
      }
      const widths=axes.map(a=>Math.max(...a)-Math.min(...a));
      const ratio=widths[2]/K/Math.max(widths[0],widths[1]);
      const center=axes.map(a=>(Math.min(...a)+Math.max(...a))*.5);
      const radius=Math.max(...widths.slice(0,2))*.5;
      const hub=verts.at(-3);
      const slices=[];
      for(const offset of [2,5])for(let i=0;i<3;i++){
        // 第二道管壁末端的三个独立角点，应分别围着花萼中心。
        const idx=body*3-18+i*6+offset;
        slices.push(m.p.slice(3*idx,3*idx+3));
      }
      const mean=[0,1,2].map(j=>slices.reduce((sum,p)=>sum+p[j],0)/slices.length);
      const joint=dist(mean,hub);
      const item={center,radius,ratio,colors:colors.size,joint};
      check(ratio>.861&&ratio<1.14,'果皮扁平或拉长',item);
      check(colors.size>=12,'缺少蒂痕和果肩过渡',item);
      check(Math.min(...skinned)>.001&&Math.max(...skinned)<.23,'果梢没有随枝条动',item);
      const root=m.w[3*(end-1)];
      check(root>.001&&Math.abs(m.w[body*3-1]-root)<.024,'短梗和果面风量差过大',{root,tip:m.w[body*3-1]});
      check(joint<.00001,'梗与蒂错位',item);
      for(const other of all)check(dist(other.center,center)>(radius+other.radius)*.979,'同一簇相穿',[item,other]);
      all.push(item);row.readings.push(item);
    }
  }
  console.log(season,row.faces,row.shrubs,row.fruit,row.detail,report.issues.length);
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'berries.json'),JSON.stringify(report,(_,x)=>typeof x==='number'?+x.toFixed(7):x,2));
assert.deepEqual(report.issues,[]);
