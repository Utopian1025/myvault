// node scripts/test-life-shoals.cjs [证据目录] [all|lake,...] [summer,winter,...] [frames]
// 以实际近景骨骼的摆尾查水面与硬体素。按完整游程逐帧查鱼种、体长、水深和间距。
// 模型当帧顶点全查硬体素，床面查极值和间隔采样。观测时不改存档与时钟。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=process.argv[2]&&path.resolve(process.argv[2]),ids=(process.argv[3]&&process.argv[3]!=='all'?process.argv[3]:'lake,jungle,desert,snow,antarctic,brook,metro,beach,sea').split(',');
const seasons=(process.argv[4]||'summer,winter,spring,autumn').split(',');
const frame=vm.createContext({window:{},console,performance}),P=require('./load-landscapes.cjs')(frame);
const source=name=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8').replace(/\r\n/g,'\n');
for(const name of ['aqua3d','watershed','biome'])vm.runInContext(source(name),frame,{filename:name});
const D=P.DEST,R=P.RIVER_LIFE,F=P.FISHERY,A=P.AQUA,S=P.FISHDEX,B=P.BIOME;
const build=require('./water-solids.cjs')(frame,source);
const report=[],num=+(process.argv[5]||420),simple=n=>+n.toFixed(5);
if(dir)fs.mkdirSync(dir,{recursive:true});
const out=()=>{
  if(dir)fs.writeFileSync(path.join(dir,'shoals.json'),JSON.stringify(report,null,2));
};
const names=(arr)=>arr.map(p=>p.index+' '+p.species+' '+p.cm).join('|');
function test(id,season){
  const world=D.build(id,{season,snow:season==='winter'}),{solid}=build(world,id);
  const water=D.B[id].wl;
  const summary={id,season,frames:0,poses:0,vertices:0,bedSamples:0,errors:{},issues:{},counts:{}};
  let top=100,bottom=100,space=100;
  if(id==='lake')summary.nocturnal={};
  const bad=(key,detail)=>{
    summary.issues[key]??=detail;
    summary.errors[key]=(summary.errors[key]||0)+1;
  };
  P.G={save:{econ:{metro:{}}}};
  const W=P.WATERSHED,model=W.create(17439,1968421);
  const live=P.G.save.econ.metro;
  for(const phase of ['day','night','dawn','dusk'])for(const on of [false,true]){
    live.watershed=on?model:null;
    const before=JSON.stringify(live.watershed);
    let seen;
    for(let f=0;f<num;f++){
      // 错开各时段与帧率，最长一轮包含多个转身。
      const t=f*.21971+['day','night','dawn','dusk'].indexOf(phase)*12.91;
      const batch=D.shoals(id,t,phase,season);
      const line=names(batch);
      if(f===0){
        seen=line;
        const key=phase+(on?'Live':'');
        summary.counts[key]=batch.length;
        if(id==='lake'){
          const night=phase==='dusk'||phase==='night',list={};
          for(const fish of ['glowfish','mooneel']){
            const bodies=batch.filter(q=>q.species===fish);
            list[fish]=bodies.map(q=>q.cm);
            if(night?!bodies.length:bodies.length>0)bad('nightLife',{season,key,fish,bodies});
            if(fish==='mooneel'&&bodies.length>1)bad('crowd',{key,fish,bodies});
          }
          summary.nocturnal[key]=list;
        }
        if(!on&&!batch.length)bad('noLife',phase);
      }
      if(line!==seen)bad('change',{t,phase,on,seen,line});
      summary.frames++;
      const group={};
      for(let i=0;i<batch.length;i++){
        const p=batch[i],def=S.BY[p.species],h=F.place(id,p);
        summary.poses++;
        const miss={phase,on,t,p,h};
        if(!R.active(def,id,phase,season)||F.room(h,def)<p.cm||p.cm<def.size[0]||Math.abs(p.size*45-p.cm)>1e-9)bad('habitat',miss);
        if(!Number.isFinite(p.u+p.v+p.z+p.size+p.pitch+p.yaw))bad('invalid',miss);
        const supply=B.fishing(id,def,h,p.cm);
        group[p.species]=(group[p.species]||0)+1;
        if(supply&&(supply.closed||group[p.species]>Math.ceil(supply.remaining)))bad('stock',{...miss,supply});
        if(p.z>=water||p.z<D.bed(id,p.u,p.v)||solid(p.u,p.v,p.z))bad('center',miss);
        for(let k=0;k<i;k++){
          const a=batch[k],d=Math.hypot(p.u-a.u,p.v-a.v,(p.z-a.z)*.408)-.5*(p.size+a.size);
          space=Math.min(d,space);
          if(d<0)bad('overlap',{...miss,a,d});
        }
        if((f*3+i)%17)continue;
        const mesh=new P.g3.Mesh(),pose={pitch:p.pitch,wag:.18,phase:t*8+i*.3,lod:1};
        A.swim(p.species,pose,p.size,t,p.index*.97);
        A.put(mesh,p.species,p.u,p.v,p.z,p.yaw,p.size,pose);
        const v=mesh.p;
        if(!v.length)bad('noModel',miss);
        let low=-1,below=1e6;
        const bed=j=>{
          const floor=D.bed(id,v[j],v[j+1]);
          summary.bedSamples++;
          bottom=Math.min(bottom,v[j+2]-floor);
          if(floor>v[j+2]+.003)bad('floor',{...miss,vertex:v.slice(j,j+3),floor});
        };
        for(let j=0;j<v.length;j+=3){
          const x=v[j],y=v[j+1],z=v[j+2];summary.vertices++;
          top=Math.min(top,water-z);
          if(z>water+.002)bad('surface',{...miss,x,y,z});
          if(solid(x,y,z))bad('solid',{...miss,x,y,z});
          if(z<below){low=j;below=z;}
          if(j%207===0)bed(j);
        }
        if(low>=0)bed(low);
      }
    }
    if(before!==JSON.stringify(live.watershed))bad('changedSave',phase);
  }
  Object.assign(summary,{top:simple(top),bottom:simple(bottom),space:simple(space)});
  report.push(summary);out();
  console.log(id,season,summary.poses,summary.vertices,summary.errors);
}
for(const season of seasons)for(const id of ids)test(id,season);
if(!report.length||report.some(r=>Object.keys(r.errors).length||!r.poses||!r.vertices))process.exitCode=1;
