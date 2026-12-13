// 每个案例都从实际三角网格重算一份，逐格比较所有实心、柔软、透光和遮蔽值。
// node scripts/test-furniture-layer.cjs
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const {P,context,econ,load}=require('./isolated-castle.cjs')(),F=P.FORT;
for(const id of ['js/atelier','art/meshes/cityTreasures','js/coffee3d'])load(id);
const source=n=>fs.readFileSync(path.resolve(__dirname,'../renderer/js',n+'.js'),'utf8').replace(/\r\n/g,'\n');
const island=source('island'),gpu=source('isle3d');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j);};
const model=vm.runInContext(`const Math=globalThis.Math;
(()=>{
const PP=window.PP,F=PP.FORT,Z=F.Z,FURN=PP.FURN,E=PP.econ.E,g3={MAT:PP.g3.MAT};
let navC=null,navB=null;
${island.match(/  const VX = [^\n]+/)[0]}
${part(island,'  function voxStart(','  function voxStep(')}
${part(island,'  const UNDER_F =','  const vAt =')}
const gl={createTexture:()=>({}),activeTexture(){},bindTexture(){},pixelStorei(){},texImage3D(){},deleteTexture(){},texParameteri(){}};
const ok=true;
${part(gpu,'  let voxT=null;','  function updateVox(')}
let patch;
g3.updateVox=(V,old,next)=>{
  const d=lightingData.get(V).cpu;
  patch=reviseLight(V,d,Math.ceil(V.nx/2),Math.ceil(V.ny/2),Math.ceil(V.nz/2),old,next);
};
function make(m,full){
  const B=voxStart(m,null);
  fillVox(B,null);
  if(full)stampUnder(B.V);
  else stampFurniture(B.V);
  prepareVox(B.V,VX,VZ,null);
  if(!full)voxT=lightingData.get(B.V);
  return B.V;
}
return {make,stampFurniture,light:V=>lightingData.get(V).cpu,patch:()=>patch,
   clearPaths(V){navB={V};navC={V}},invalid:()=>navB===null&&navC===null};
})()`,context);
const b=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength);
function equal(a,c,label){
  assert(a&&c,label+' 数据缺失');
  if(b(a).equals(b(c)))return;
  let i=0;while(a[i]===c[i]&&i<a.length)i++;
  throw Error(label+' 第 '+i+' 格，局部 '+a[i]+' 全量 '+c[i]);
}
const layout=econ.layout.map(it=>({...it}));
const cases=[
  ['start',layout],
  ['turn',layout.filter(it=>!['cushions','rocker0'].includes(it.f)).map(it=>it.f==='yarn'?{...it,u:7,v:25.5,r:1}:it)],
  ['empty',[]],
  ['workshop',[{f:'table',room:'living',u:9,v:24,r:2},{f:'desk',room:'living',u:9.2,v:24,r:1},{f:'sidetable',room:'library',u:26,v:12,r:3}]],
  ['undo',layout],
];
for(const season of (process.argv.includes('--winter')?['summer','winter']:['summer'])){
  const opts={season,snow:season==='winter',cut:null,focus:null,pots:[],finishes:{},deco:[],pinkBed:false};
  const base=F.build({...opts,furn:[]});let V;
  for(const [name,list] of cases){
    econ.layout=list.map(it=>({...it}));
    const o={...opts,furn:P.FURN.layout(econ)};
    const t=performance.now();
    base.fitting={mesh:F.furnitureMesh(o)};
    const build=performance.now();
    if(!V)V=model.make(base,false);
    else{
      model.clearPaths(V);
      model.stampFurniture(V);
      assert(model.invalid(),'仍沿用旧导航');
    }
    const done=performance.now();
    const full=F.build(o);
    assert.equal(full.p.length,base.p.length+base.fitting.mesh.p.length,'三角面总数不同');
    full.fitting={};
    const expected=model.make(full,true);
    for(const k of ['nx','ny','nz','u0','v0','z0'])assert.equal(V[k],expected[k],k+' 边界改变');
    equal(V.g,expected.g,'碰撞');
    equal(model.light(V),model.light(expected),'遮蔽');
    console.log(JSON.stringify({season,name,objects:o.furn.length,tri:base.fitting.mesh.p.length/9,
      cells:V.g.length,light:model.light(V).length,undo:V.undo.length,box:model.patch(),buildMs:Math.round(build-t),voxelMs:Math.round(done-build)}));
  }
}
