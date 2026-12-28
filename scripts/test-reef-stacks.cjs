// node scripts/test-reef-stacks.cjs [证据目录]
// 用正式造礁、地形和游泳体素复核海蚀槽。三角面接触另算平面投影，不回调造景里的横向射线。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {sin,cos,abs,min,max,hypot}=Math,K=2.83/1.155;
const src=name=>fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+name+'.js'),'utf8').replaceAll('\r\n','\n');
const ctx=vm.createContext({window:{},console,performance,Math,Date});
const P=require('./load-landscapes.cjs')(ctx),D=P.DEST;
const out=process.argv[2],log=P.stackQA=[];
if(out)fs.mkdirSync(out,{recursive:true});
const model=src('wildlands3d')
  .replace('const skin=reefSkin(m,start);','const skin=reefSkin(m,start); PP.stackQA.push({first:start,end:m.p.length,p,r,h,sd,wl,roots:[]});')
  .replace('function barnacle(m,hit,r,sd){','$&PP.stackQA.at(-1).roots.push({kind:"shell",p:hit.p,i:m.p.length});')
  .replace('function seaPlume(m,p,a,s,sd){','$&PP.stackQA.at(-1).roots.push({kind:"fan",p,i:m.p.length});')
  .replace('else reefShelf(m,hit.p,dir,r,key);','else {PP.stackQA.at(-1).roots.push({kind:"plate",p:hit.p,i:m.p.length});reefShelf(m,hit.p,dir,r,key);}')
  .replace('ribbonGrass(m,q,min(wl-q[2]-.278,.91+.94*H(i,sd)),sd2,true);',
    '{PP.stackQA.at(-1).roots.push({kind:"alga",p:q,i:m.p.length});$&}');
vm.runInContext(model,ctx,{filename:'wildlands3d'});
const js=src('island');
function chunk(name){
  const a=js.indexOf('  function '+name+'('),b=js.indexOf('\n  }',a);
  assert(a>0&&b>a,name);
  return js.slice(a,b+4);
}
const defs=js.match(/^  const (?:VX|vAt|BODYC|SWH) = [^\n]+/gm);
assert.equal(defs.length,4);
const bake=vm.runInContext(`(()=>{
  const g3=window.PP.g3,PP=window.PP;
  ${defs.join('\n')}
  ${['voxStart','fillVox','bodyHits','hitsVolume','clearColumns'].map(chunk).join('\n')}
  let V;
  const voxels=()=>V;
  return (m,id)=>{
    const b=voxStart(m,id);fillVox(b,null);V=b.V;
    return {hit:bodyHits,clear:(a,b)=>clearColumns(V,a,b,BODYC)};
  };
})()`,ctx);
function touches(p,begin,end,q){
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  for(let i=begin;i<end;i+=9){
    if(q[2]<min(p[i+2],p[i+5],p[i+8])-1e-6||q[2]>max(p[i+2],p[i+5],p[i+8])+1e-6)continue;
    const a=[p[i+3]-p[i],p[i+4]-p[i+1],(p[i+5]-p[i+2])/K];
    const b=[p[i+6]-p[i],p[i+7]-p[i+1],(p[i+8]-p[i+2])/K];
    const c=[q[0]-p[i],q[1]-p[i+1],(q[2]-p[i+2])/K];
    const aa=dot(a,a),ab=dot(a,b),bb=dot(b,b),ac=dot(a,c),bc=dot(b,c),det=aa*bb-ab*ab;
    if(det<1e-18)continue;
    const x=(bb*ac-ab*bc)/det,y=(aa*bc-ab*ac)/det;
    if(x< -1e-7||y< -1e-7||x+y>1.0000001)continue;
    const e=hypot(...c.map((v,j)=>v-x*a[j]-y*b[j]));
    if(e<1e-7)return e;
  }
  return Infinity;
}
const results=[];
for(const id of ['sea','beach']){
  log.length=0;
  const m=D.build(id,{season:'summer'}),vox=bake(m,id),floor=require('./field-ground.cjs')(D,id);
  const stats={id,faces:m.p.length/9,stones:log.length,hard:0,nearby:0,up:0,blocked:0,roots:{},contact:0,faults:[],rises:[]};
  results.push(stats);
  assert(stats.faces<250000&&log.length>7);
  for(const {first,end,p,r,h,sd,wl,roots} of log){
    for(let i=first;i<end;i+=3){
      assert.equal(m.m[i/3]&31,P.g3.MAT.rock);
      assert.equal(m.w[i/3],0);
      assert(Number.isFinite(m.p[i]+m.p[i+1]+m.p[i+2]+m.c[i]+m.c[i+1]+m.c[i+2]));
      stats.hard++;
    }
    for(const {kind,p:q,i} of roots){
      const d=touches(m.p,first,end,q);
      if(!Number.isFinite(d))stats.faults.push({sd,kind,i,point:q});
      stats.contact=max(stats.contact,d);
      stats.roots[kind]=(stats.roots[kind]||0)+1;
    }
    if(!roots.length)continue;
    // 从四周的实水带沿近岸方向短游，成功后用整列步进确定可以原地上浮。
    // 石背、浅滩和水下封口各有本来的遮挡，记录受阻的方向，不把它们计作通路。
    for(let k=0;k<24;k++){
      const yaw=k*Math.PI/12,a=cos(yaw),b=sin(yaw);
      for(let j=0;j<8;j++){
        const d=r+.489+.377*j,u=p[0]+a*d,v=p[1]+b*d;
        if(!D.inside(u,v,.51,id))continue;
        const z=max(floor(u,v)+.456,wl-5.631),from=[u+(8.5/30)*a,v+(8.5/30)*b,z];
        if(z>wl-1.56||!D.inside(from[0],from[1],.248,id)||vox.hit(...from))continue;
        const near=[u,v,z],up=[u,v,wl-.4];
        stats.nearby++;
        if(!vox.clear(from,near)||!vox.clear(near,up)){stats.blocked++;continue;}
        assert(!vox.hit(...near)&&!vox.hit(...up));
        stats.up++;
        stats.rises.push({sd,r,h,angle:k,from,near,up,away:d-r});
        break;
      }
    }
  }
  if(id==='sea'){
    assert(stats.roots.fan>5&&stats.roots.plate>5&&stats.roots.alga>1);
    assert(vox.clear([13.167,9.391,-3.678],[13.167,9.391,-.028]),'原水母机位不能上浮');
    assert(vox.hit(15.75,8.93,-1.766),'主岩悬层缺少实体');
  }
  if(out)fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(stats,null,2));
  const {rises,...brief}=stats;
  console.log(JSON.stringify(brief));
  assert.equal(stats.faults.length,0,'壳和珊瑚的附着点应在本体实面');
  assert(stats.roots.shell>36&&stats.up>12&&stats.hard>10000);
}
