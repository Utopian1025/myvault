// node scripts/test-gate-sprigs.cjs [改前的 gateCrown3d.js]
// 传送门的草穗不当台阶。门侧垫脚石、木柱与中央踏步仍须与几何相符。
// 连续步进另见 test-berth-map.cjs 目录 all 30,60。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const context=vm.createContext({window:{},console,performance});
const P=require('./load-landscapes.cjs')(context),D=P.DEST,M=P.g3.MAT;
const live=P.GATECRAFT,path=process.argv[2];
let prev;
if(path){
  vm.runInContext(fs.readFileSync(path,'utf8'),context,{filename:path});
  prev=P.GATECRAFT;P.GATECRAFT=live;
}
const tallies={doors:0,banks:0,leaves:0,stone:0,flowers:0},issues=[];
const counts={};
for(const season of ['spring','summer','autumn','winter'])for(const id of ['',...D.LIST]){
  const z=id?D.gateBase(D.surfZ(id,D.GATE.u,D.GATE.v-1.5)):0;
  const draw=craft=>{
    const m=new P.g3.Mesh();
    P.GATECRAFT=craft;
    D.doorFrame(m,D.GATE.u,D.GATE.v,z,D.PK.gate,id,{season,snow:season==='winter'});
    return m;
  };
  const old=prev&&draw(prev),m=draw(live);
  if(old){
    for(const field of ['p','m','c','n','w']){
      const a=old[field],b=m[field];
      assert.equal(a.length,b.length,id+' '+field);
      if(field==='w'){
        for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
          const mat=m.m[i]%32;
          assert((mat===M.leaf||mat===M.flat)&&b[i]>0&&b[i]<.12&&m.p[3*i+2]-z<5.8,id+' 不应修改草丛之外的顶点 '+i);
        }
      }else assert(a.every((n,i)=>n===b[i]),id+' '+field+' 发生变化');
    }
  }
  (counts[id||'home']||=[]).push(m.w.length/3);
  let banks=0,stone=0;
  const sides=new Set();
  // 按门梁以下的实际模型检查，不把屋顶草帘或人物背后的远山算进来。
  for(let i=0;i<m.w.length;i+=3){
    const mat=m.m[i]%32,x=(m.p[i*3]+m.p[i*3+3]+m.p[i*3+6])/3-D.GATE.u;
    const h=(m.p[i*3+2]+m.p[i*3+5]+m.p[i*3+8])/3-z;
    if(h>5.8)continue;
    // fillVox 对每个面取三顶点，只要有一点有正风量就写入软层。
    const soft=m.w[i]>0||m.w[i+1]>0||m.w[i+2]>0;
    const check=(msg)=>{if(issues.length<12)issues.push({id,season,face:i/3,x,h,msg});};
    // 门柱的刨痕也用 flat，穗心则紧邻它自己的花瓣。
    const flower=mat===M.flat&&Math.abs(x)>1.55&&h>1&&m.m[i-1]%32===M.leaf;
    if(mat===M.leaf||flower){
      if(!soft)check('叶片或穗心挡人');
      if(mat===M.leaf)tallies.leaves++;
      else tallies.flowers++;
      if(h<3&&Math.abs(x)>2){banks++;sides.add(Math.sign(x));}
    }else if([M.stone,M.rock,M.plank,M.snow].includes(mat)){
      if(soft)check('石台或门柱不再承重');
      if(h<2)stone++;
    }
  }
  if(id&&!['antarctic','metro','desert'].includes(id)){
    assert(banks&&sides.size===2,id+' '+season+' 两边石缝需有草');
    tallies.banks+=2;
  }
  assert(stone&&m.sway===0,id+' '+season+' 不应污染相邻几何');
  tallies.doors++;tallies.stone+=stone;
}
console.log({counts,tallies,compared:!!prev});
assert.deepEqual(issues,[]);
