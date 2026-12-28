// node scripts/test-field-growth.cjs
// 在同一机位冻结动画相位与天气，只推进最后一次养护经过的时间。比较真正送入 WebGL 的几何。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {P,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const F=P.FIELDWORK,D=P.DEST,e=P.econ.E();
let now=+new Date(2026,6,10,12,5),wind=.34,rain=.08;
context.Date=class extends Date{static now(){return now;}};
P.env={get:()=>({fx:{wind,rain}})};
P.season=()=>'summer';
const fs=e.fieldwork={};
const names=Object.keys(F.cards),log={},deep=require('./test-depth-craft.cjs')(F,context.Date);
function finish(id,choice){
  let s=F.state(id),j=0;
  do{
    const i=j===0&&choice!=null?choice:F.guide(id,s);
    const action=F.resolve(F.pieces(id)[i],s,now);
    assert(action.changed,id+' 走不下去 '+action.text);
    s=fs[id]=action.s;
    if(++j>40)throw Error(id+' 死循环');
  }while(!s.done);
  return s;
}
function material(id,age){
  const s=fs[id];s.habitat.since=now-age;s.changed=now-4000;
  const before=JSON.stringify(fs);
  const views=F.pieces(id).map(site=>{
    let m;
    if(site.craft)m=deep.draw(id,site.i);
    else{
      const floor=require('./field-ground.cjs')(D,id);m=new P.g3.Mesh();
      P.FIELD_ART.moving(m,id,floor,{t:3.714,player:{u:site.x,v:site.y}});
    }
    for(const key of ['p','n','c','m'])assert(m[key].every(Number.isFinite),id+' '+site.nm+' '+key);
    return site.craft?deep.mesh(m,site.i):m.p;
  });
  assert.equal(before,JSON.stringify(fs),id+' 画面推进了工序');
  return views;
}
for(const id of names){
  assert.equal(F.fishingRate(id),1);
  finish(id);
}
for(const id of names){
  const s=finish(id,F.revisit(id).i);
  assert(s.habitat.imported);
  const early=material(id,2000),phase=F.ecology(id).phase,rate=F.fishingRate(id);
  const late=material(id,50*60000);
  const seasonPass=late.filter((v,i)=>v.length!==early[i].length||v.some((x,j)=>x!==early[i][j])).length;
  assert.equal(phase,0);
  assert.equal(F.ecology(id).phase,3);
  assert(seasonPass>0,id+' 只有文字变化');
  if(['lake','sea','antarctic'].includes(id)){
    assert(rate<.78&&F.fishingRate(id)<rate&&F.fishingRate(id)>=.6);
  }else assert.equal(rate,1);
  const size=v=>Math.max(...v.map(a=>Math.round(a.length/9)));
  log[id]=[seasonPass,size(early),size(late)];
}
for(const id of ['savanna','meadow','beach']){
  rain=0;const dry=material(id,50*60000);
  rain=.92;const wet=material(id,50*60000);
  assert(wet.some((v,i)=>v.length!==dry[i].length||v.some((x,j)=>x!==dry[i][j])),id+' 画面不受降雨影响');
}
console.log(JSON.stringify({worlds:names.length,sites:names.length*3,ages:[0,3],changes:log}));

// 取真实鱼头、尾鳍与双眼之间的整段网格，查水线和坡底。连鱼篓里的小鱼也要留在篓口内。
if(process.argv.includes('--schools')){
  let fish=0,vertices=0,above=Infinity,below=Infinity,rim=Infinity;
  for(const id of ['lake','sea']){
    const floor=require('./field-ground.cjs')(D,id),water=D.B[id].wl;
    for(const site of F.sites(id)){
      if(!site.i&&id==='sea')continue;
      if(site.i&&fs[id].form!==site.i)finish(id,3-site.i);
      fs[id].habitat.since=now-50*60000;
      const count=fish;
      for(let step=0;step<71;step++){
        const m=new P.g3.Mesh(),{pk,stem,ball}=m;
        let here=false,start=-1,eyes=0;
        m.pk=function(k){here=site.pk===k;return pk.apply(this,arguments);};
        m.stem=function(a,b,r,s){
          if(here&&Math.abs(r/s-.067/.399)<1e-9){
            assert(start<0);start=m.p.length;eyes=0;
          }
          return stem.apply(this,arguments);
        };
        m.ball=function(){
          const value=ball.apply(this,arguments);
          if(start>=0&&++eyes===2){
            for(let j=start;j<m.p.length;j+=3){
              const x=m.p[j],y=m.p[j+1],z=m.p[j+2];vertices++;
              if(site.i){
                above=Math.min(above,water-z);
                below=Math.min(below,z-floor(x,y));
              }else{
                const base=D.surfZ(id,site.u,site.v);
                rim=Math.min(rim,.299-Math.hypot(x-site.u+.172,y-site.v+.318));
                above=Math.min(above,base+3.221-z);
                below=Math.min(below,z-base-2.792);
              }
            }
            fish++;start=-1;
          }
          return value;
        };
        P.FIELD_ART.moving(m,id,floor,{t:step*.191,player:site});
      }
      assert(fish>count,site.nm+' 未捕获幼鱼');
    }
  }
  console.log(JSON.stringify({fish,vertices,above,below,rim}));
  assert(above>0&&below>0&&rim>0,'幼鱼穿出水线、坡底或篓口');
}
