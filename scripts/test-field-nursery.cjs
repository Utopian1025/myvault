// node scripts/test-field-nursery.cjs OUT lake|sea [--report]
// 取实机蹲姿回看的眼位，向一尾尾鱼的鳃心投射。只跳过水/玻璃和目标自身。
// 扣除透明度、水折射、草叶像素舍弃与风摆需要看同机位实拍，这里只检查不透明几何。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {boot,day}=require('./isolated-habitats.cjs');
const [out,id]=process.argv.slice(2);
const eyes={lake:[[27.1797,28.90254,6.22233],[15.53806,24.30692,6.1244]],
  sea:[[14.31727,23.38994,6.30069],[38.77445,24.57577,6.31582]]};
if(!out||!eyes[id])throw Error('需要证据目录和 lake 或 sea');
fs.mkdirSync(out,{recursive:true});
const report={id,eyes:eyes[id],banks:[],limits:{above:Infinity,below:Infinity},vertices:0,success:false};
const {near,first}=require('./field-ray.cjs');
async function run(){
  const {P,context}=require('./isolated-castle.cjs')();
  require('./load-landscapes.cjs')(context);
  const D=P.DEST,F=P.FIELDWORK,floor=require('./field-ground.cjs')(D,id);
  const m=D.build(id,{season:'summer',snow:false});
  report.fixed=m.p.length/9;
  for(const i of [1,2]){
    const w=await boot({at:+new Date(2026,6,18,11,33)}),WF=w.P.FIELDWORK;
    w.P.isle.dest=()=>id;
    for(let round=0;round<2;round++){
      for(let j=0;j<32;j++){
        const s=WF.state(id),k=round&&!j?3-i:WF.guide(id,s);
        const r=WF.use(WF.sites(id)[k],s.rev,null,1,WF.ecology(id));
        assert(r.changed,id+' '+r.text);
        if(r.finished)break;
      }
      assert.equal(WF.state(id).round,round+1);
      w.advance(day);
    }
    P.econ.E().fieldwork=w.e.fieldwork;
    P.BIOME=w.P.BIOME;
    context.Date=class extends Date{static now(){return w.at();}};
    const site=F.sites(id)[i],eye=eyes[id][i-1];
    const bank={i,site:site.nm,stock:F.ecology(id).margin,blocked:{},all:0,seen:0,worst:1};
    const selected=near(m,eye,[site.wu,site.wv,D.B[id].wl],'static');
    report.banks.push(bank);
    for(let frame=0;frame<24;frame++){
      const fishes=[],mesh=new P.g3.Mesh(),{pk,stem,ball}=mesh;
      let here=false,fish=null,pair;
      mesh.pk=function(n){here=n===site.pk;return pk.apply(this,arguments);};
      mesh.stem=function(a,b,r,s){
        if(here&&Math.abs(r/s-.067/.399)<1e-9){
          assert.equal(fish,null);pair=0;fish={at:b,start:mesh.p.length};
        }
        return stem.apply(this,arguments);
      };
      mesh.ball=function(){
        const v=ball.apply(this,arguments);
        if(fish&&++pair===2){
          fish.end=mesh.p.length;fishes.push(fish);
          for(let j=fish.start;j<fish.end;j+=3){
            const x=mesh.p[j],y=mesh.p[j+1],z=mesh.p[j+2];report.vertices++;
            report.limits.above=Math.min(report.limits.above,D.B[id].wl-z);
            report.limits.below=Math.min(report.limits.below,z-floor(x,y));
          }
          fish=null;
        }
        return v;
      };
      P.FIELD_ART.moving(mesh,id,floor,{t:frame*.541,player:site});
      assert.equal(fishes.length,bank.stock.count[i],'水域与鱼群总数不符');
      const all=selected.concat(near(mesh,eye,[site.wu,site.wv,D.B[id].wl],'live'));
      let shown=0;
      for(const fish of fishes){
        const hit=first(all,eye,fish);
        if(hit){
          const key=hit.source+'-'+hit.k;
          const b=bank.blocked[key]||={count:0,points:[]};b.count++;
          if(b.points.length<4)b.points.push(hit.A.map(a=>+a.toFixed(3)));
        }else shown++;
      }
      bank.seen+=shown;bank.all+=fishes.length;bank.worst=Math.min(bank.worst,shown/fishes.length);
    }
    console.log(bank.site,bank.seen+'/'+bank.all,'单帧最少',bank.worst,JSON.stringify(bank.blocked));
  }
  console.log('水面和底床余量',report.limits,'三角面',report.fixed);
  assert(report.limits.above>0&&report.limits.below>0,'水层越界');
  if(!process.argv.includes('--report')){
    for(const a of report.banks)assert(a.all>0&&a.seen/a.all>=.64&&a.worst>=.28,a.site+' 近岸鱼群被挡');
    report.success=true;
  }
}
run().catch(e=>{report.error=e.stack;console.error(e);process.exitCode=1;}).finally(()=>{
  fs.writeFileSync(path.join(out,id+'-rays.json'),JSON.stringify(report,null,2));
});
