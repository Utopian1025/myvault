// node scripts/test-cliff-outline.cjs out [renderer/art/flight] [--report]
// 不依赖地形生成器，从实际飞行文件的底面取 24 个角度的投影。
// 检查岩床是否在末端前已经聚成一个尖点，以及海面和岛底之间的余量。
'use strict';
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path'),assert=require('node:assert/strict');
const [dir,source='renderer/art/flight']=process.argv.slice(2),reportOnly=process.argv.includes('--report');
const {P,load}=require('./isolated-castle.cjs')();
load('js/airways');load('js/tideway');
const A=P.AIRWAYS,T=P.TIDEWAY,results=[],issues=[];
const round=v=>Math.round(v*1000)/1000,avg=v=>v.reduce((s,c)=>s+c,0)/v.length;
for(const s of A.all){
  const file=path.resolve(source,s.key+'.js');
  const data=z.gunzipSync(Buffer.from(fs.readFileSync(file,'utf8').split('"')[1],'base64'));
  const {nodes,faces}=A.decode(s,data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
  const view=new DataView(nodes.buffer,nodes.byteOffset,nodes.byteLength),stone=[],alive=new Set(faces);
  for(const i of alive){
    const j=i*12,mat=nodes[j+11]&31;
    if(mat!==P.g3.MAT.rock&&mat!==P.g3.MAT.pice)continue;
    const h=view.getInt16(j+4,true)/128*A.K;
    if(h>=0)continue;
    stone.push([view.getInt16(j,true)/128,view.getInt16(j+2,true)/128,h]);
  }
  assert(stone.length>4);
  const depth=-Math.min(...stone.map(p=>p[2]));
  const apertures=[],lower=[],atSea=s.h-depth<=T.WATER;
  for(let j=0;j<24;j++){
    const a=j*Math.PI/24,u=Math.cos(a),v=Math.sin(a);
    let lo=Infinity,hi=-Infinity,x=Infinity,y=-Infinity;
    for(const [p,q,h] of stone){
      const dx=p*u+q*v;
      lo=Math.min(lo,dx);hi=Math.max(hi,dx);
      if(-h>=.844*depth){x=Math.min(x,dx);y=Math.max(y,dx);}
    }
    apertures.push((y-x)/(hi-lo));lower.push(y-x);
  }
  const reach=avg(apertures),gap=s.h-depth-T.WATER;
  const row={id:s.key,vertices:stone.length,depth:round(depth),gap:round(gap),span:round(avg(lower)),ratio:round(reach),narrowest:round(Math.min(...apertures))};
  results.push(row);
  if(!atSea&&(reach<.166||Math.min(...apertures)<.07||gap<8.61))issues.push(s.key);
  if(atSea!==['metro','lake','beach','sea'].includes(s.key))issues.push(s.key+' 海平面');
}
console.table(results);console.log({issues});
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'outline.json'),JSON.stringify({results,issues},null,2));
if(!reportOnly)assert.deepEqual(issues,[]);
