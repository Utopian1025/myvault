// node scripts/test-flower-pool.cjs [输出.json]
// 用四个真实盆位和原花房动作的时间线查采后留水、换种、回退和再次浇水。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {kit,press,point}=require('./test-flower-contact.cjs'),{P,ctx}=kit;
const F=P.FORT,L=P.LIFE,E=P.econ,g=P.g3;
const {abs,max,min}=Math;
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replaceAll('\r\n','\n');
const section=(a,b)=>{
  const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
  assert(i>=0&&j>i,a);return src.slice(i,j);
};
const scripted=new Function('PP','fp',section('  const potList=','  function opts(')+section('  function potDisplay(','  function potFloor(')+'\n  return potDisplay;');
const c=E.E();
let water=0,clock=1800000000000;
ctx.Date=class extends Date{static now(){return clock;}};
E.main=()=>null;E.act=()=>true;P.ui={toast(){}};
P.CIV={useWater:q=>{water+=q;return true;}};
const log={attempts:0,cancelled:0,saves:0,dry:0,shallow:0,watered:0,poses:0,mesh:0,checks:0,uncached:0,maxGap:0,retained:0,peaks:{},jets:0,maxJet:0};
const prepare=(i,id,wet)=>{
  c.gh={temp:'mild',pots:Array(4).fill(null)};
  if(!id)return;
  c.gh.pots[i]={id,tl:clock,wet:wet?clock+720000:0,pol:true,g:1};
};
function draw(i,p){
  const m=new g.Mesh(),ps=[];
  ps[i]=p;
  // 只取目标盆。其余条件与正式 g3.detail 的缓存和批次一致。
  F.potContents(m,{entries:()=>[[i,ps[i]]]});
  assert(m.m.length&&m.m.every(v=>v>>5===160+i));
  assert(m.p.every(Number.isFinite)&&m.n.every(Number.isFinite)&&m.c.every(Number.isFinite));
  const [x,y]=F.GPOTS[i],b={line:null,soil:null,leaf:0,peak:0,drain:false};
  for(let j=0;j<m.p.length;j+=3){
    const h=m.p[j+2],mat=m.m[j/3]%32;
    if(h<1){
      assert(mat===g.MAT.glass&&h>=.46&&h<=.611,'溢流管');
      b.drain=true;
      continue;
    }
    if(mat===g.MAT.water||mat===g.MAT.soil){
      if(abs(x-m.p[j])+abs(y-m.p[j+1])<.0001)b[mat===g.MAT.water?'line':'soil']=h;
    }else{
      if(h>1.739)b.leaf++;
      b.peak=max(b.peak,h);
    }
  }
  log.mesh++;return {m,b};
}
function close(a,b){
  assert(Number.isFinite(a)&&abs(a-b)<.00002,JSON.stringify({a,b}));
  log.checks++;
}
function processSlot(i,from,to,wet){
  prepare(i,from,wet);log.attempts++;
  const old=L.potView(i),prior=draw(i,old);
  if(from){
    const raw=E.fits;E.fits=()=>false;
    assert(!L.potHarvest(i)&&!L.potBed(i)&&L.potInfo(i).id===from);
    E.fits=raw;
    assert(L.potHarvest(i));
    assert(!L.potHarvest(i)&&!L.potWater(i)&&!L.potPollinate(i)&&!L.potInfo(i));
    const key=L.ghKey();
    c.gh=JSON.parse(JSON.stringify(c.gh));
    assert.equal(key,L.ghKey());log.saves++;
  }
  const bed=L.potView(i),before=draw(i,bed),aqua=L.PL[to].aquatic;
  if(from){
    assert(bed?.spent&&bed.id===from);
    close(before.b.line,prior.b.line);
    if(from==='lotus'){
      assert(before.b.peak>2.35,'没有保留侧花苞');
      // 水面的 608 个三角形和原位叶片必须与采前逐顶点相同。
      const [x,y]=F.GPOTS[i],[u,v]=F.RM.green.c;
      const leaves=new g.Mesh();
      P.CITY.specimen(leaves,L.PL.lotus,3,x,y,1.846,Math.atan2(v-y,u-x),before.b.line-1.846,null,false,'rafts');
      assert(leaves.p.length>9000);
      const count=608*9+leaves.p.length;
      for(let j=0;j<count;j++)assert.equal(prior.m.p[j],before.m.p[j]);
      log.retained+=count/3;
    }
  }else assert(!bed&&before.b.soil);
  const fp={},preview=scripted(P,fp),w={k:'flower',i,verb:'sow',t0:0,dur:1750,hit:.777,seed:to,bed};
  const at=t=>preview(w.dur*t)[i];
  c.bag['r_'+to]=0;
  assert(!L.potSow(i,to)&&JSON.stringify(bed)===JSON.stringify(L.potView(i)));
  c.bag['r_'+to]=1;
  fp.work=w;
  const d=draw(i,at(.371));
  assert(d.b.drain===!!(from&&!aqua),'排水状态错误');
  fp.work=null;
  const reset=at(.741),v=draw(i,reset);
  assert.deepEqual(v.m.p,before.m.p,'取消后原水盘没有归位');
  assert.equal(E.count('r_'+to),1);log.cancelled++;
  fp.work=w;
  for(const t of [.071,.139,.279,.396,.482,.51,.592,.71,.777,.841,.946,.952,1]){
    if(t===.777){w.touched=true;assert(L.potSow(i,to));}
    const live=at(t),{m,b}=draw(i,live);
    if(t===.396){
      const orig=g.detail;
      try{g.detail=null;
        const test=draw(i,live);
        assert(test.m.p.length===m.p.length);
        for(let j=0;j<m.p.length;j++)assert(abs(m.p[j]-test.m.p[j])<.000015);
        log.uncached++;
      }finally{g.detail=orig;}
    }
    if(t>=.71&&t<=.946){
      const soil=aqua?b.line:b.soil;
      if(aqua)assert(b.line&&!b.soil&&b.leaf===0,'旧水生叶残留');
      else assert(!b.line&&b.soil&&b.peak<1.934,'泥面出现悬叶');
      close(soil,aqua?1.793:1.846);
      if(t===.777){
        const a=press('cat',to,t,'sow',i),seed=a.get('sown');
        let bottom=Infinity;
        for(let j=0;j<seed.shape.P.length;j+=3)bottom=min(bottom,point(seed,seed.shape.P.slice(j,j+3))[2]+.25);
        log.maxGap=max(log.maxGap,abs(bottom-soil));
        assert(abs(bottom-soil)<.003,'种子与盆面之间有空隙');
        log.poses++;
      }
    }
  }
  assert(!L.potBed(i)&&!L.potInfo(i).wet);
  assert.equal(Boolean(L.potView(i).mulch),!!from&&!aqua);
  assert.equal(E.count('r_'+to),0);
  const stock=water;
  assert(L.potWater(i)&&!L.potWater(i));
  assert.equal(water-stock,.5);
  if(aqua){
    fp.work={...w,verb:'water',hit:.522,dur:w.dur};
    let prev=1.792;
    for(const t of [.522,.554,.612,.670,.744,.782]){
      const {b}=draw(i,at(t));
      assert(b.line>prev);prev=b.line;
    }
    close(prev,1.871);log.shallow++;
    // 水珠第一次触及水面的时刻，每一滴都由器具转动后生成。只比较水珠和真实水片。
    if(!from){
      // 第 12 拍壶口已经停，满水一帧改取最后一组第 3 颗的起跳点。
      for(const phase of [8,9,10,11,13-2*.618034]){
        const t=(phase+1e-8)*.069,waterline=draw(i,at(t)).b.line;
        const q=press(['chick','polarbear','octopus','tiger'][i],to,t,'water',i);
        const droplets=q.all.filter(o=>o.key==='drop');
        const low=min(...droplets.map(o=>q.f.origin[2]+o.at[2]));
        close(low,waterline);log.jets++;log.maxJet=max(log.maxJet,abs(low-waterline));
      }
    }
  }else log.dry++;
  log.watered++;
}
for(let i=0;i<4;i++){
  for(const from of ['lotus','seagrape',null])for(const wet of from?[false,true]:[false]){
    for(const to of ['lotus','seagrape','moonfern'])processSlot(i,from,to,wet);
  }
}
assert.equal(water,.5*log.watered);
log.pass=true;
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(log,null,2));
console.log(JSON.stringify(log));
