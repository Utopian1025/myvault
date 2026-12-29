// node scripts/test-field-rills.cjs OUT [--report]
// 量取正式工位模型的凹窝、竹槽、水珠、内釉与育苗闸，按实际三角面追踪。
// 人手与提桶的入水弧另由 test-field-controls --vessels 验证。
'use strict';
process.env.TZ='Asia/Shanghai';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {boot,hour,day}=require('./isolated-habitats.cjs');
const {near,first}=require('./field-ray.cjs');
const out=process.argv[2];
if(!out)throw Error('需要输出目录');
fs.mkdirSync(out,{recursive:true});
const {P,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const D=P.DEST,F=P.FIELDWORK;
const stats={spring:{},tank:{},nursery:{},errors:{},success:false};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/2.45);
let mark='',errors=0;
const reject=(label,data)=>{
  const f=stats.errors[label]??={count:0};f.count++;errors++;
  if(!f.sample)f.sample={mark,data};
};
const intercept=(obj,name,test)=>{
  const original=obj[name];
  obj[name]=function(...a){test(...a);return original.apply(obj,a);};
};
const centre=(a,b)=>a.map((x,j)=>(x+b[j])*.5);
function soup(mesh,base,tag){
  const part=near(mesh,base,[base[0],base[1],base[2]+4],tag);
  return (a,b,range={})=>{
    for(const t of part)for(let i=0;i<3;i++)t.d[i]=a[i]-t.A[i];
    const hit=first(part,a,{at:b,...range});
    return hit&&{k:hit.k,j:hit.j,A:hit.A,source:tag};
  };
}
async function arch(id,branch){
  const w=await boot({at:+new Date(2026,6,18,11,33),settings:{weather:'sun'}}),wf=w.P.FIELDWORK;
  w.P.isle.dest=()=>id;
  const commit=i=>{
    const s=wf.state(id),site=wf.sites(id)[i??wf.guide(id,s)];
    const result=wf.use(site,s.rev,null,1,wf.ecology(id));
    assert(result.changed,id+' '+result.text);return result;
  };
  const round=idx=>{
    for(let j=0;j<35;j++){
      const a=commit(idx&&!j?0:idx&&j===1?idx:null);
      if(a.finished)return;
    }
    throw Error('没有结束 '+id);
  };
  if(id==='lake'){
    for(let i=0;i<4;i++)commit();
  }else{
    round();w.advance(day);
    round(branch);w.advance(day);
  }
  P.econ.E().fieldwork=w.e.fieldwork;
  P.BIOME=w.P.BIOME;
  context.Date=class extends Date{static now(){return w.at();}};
  const floor=require('./field-ground.cjs')(D,id),s=w.S[id],state=w.e.fieldwork[id];
  const fixed=new P.g3.Mesh(),pits=[];
  intercept(fixed,'tri',(a,b,c,col)=>{
    if((col==='#675142'||col==='#564839')&&!pits.some(p=>dist(p,a)<1e-8))pits.push(a);
  });
  P.FIELD_ART.build(fixed,id,floor,{t:0,season:'summer'});
  const set=i=>{
    const site=F.sites(id)[i],{u,v}=site,z=D.surfZ(id,u,v),base=[u,v,z];
    const trace=soup(fixed,base,'fixed');
    const frame=(t,job,progress)=>{
      const mesh=new P.g3.Mesh(),bed=[],jar=[],rain=[],pool=[],drops=[],ribbons=[],darts=[],glass=[],beaks=[],feet=[];
      let on=false,source=null,target=null,bird=false,tail=null,water=-1,waterEnd=-1,reed=false;
      intercept(mesh,'pk',pk=>{on=pk===site.pk;});
      intercept(mesh,'triN',(a,b,c,n,m,l,col,k,x,mat)=>{
        if(!on)return;
        const r=[a,b,c];
        if(col==='#476766')jar.push(r);
        if(col==='#66888b')rain.push(r);
        if(mat===P.g3.MAT.water)pool.push(r);
      });
      intercept(mesh,'tri',(a,b,c,col)=>{
        if(!on||col!=='#557b71'&&col!=='#688675')return;
        if(!target)waterEnd=mesh.p.length;
        target=a;bed.push(b,c);
      });
      intercept(mesh,'quad',(a,b,c,d,col,mat)=>{
        if(!on)return;
        if(col==='#6b9f97'||col==='#77a399'){
          source=centre(b,c);
          if(!ribbons.length)water=mesh.p.length;
          ribbons.push([a,b,c,d]);
        }
        if(col==='#619395')glass.push(centre(a,b),centre(c,d));
      });
      intercept(mesh,'ball',(x,y,z,r,h,col)=>{
        if(!on)return;
        if(col==='#c1d4bb'&&source&&!target)drops.push({p:[x,y,z],r,h});
        if(col==='#b37a4e')bird=true;
      });
      intercept(mesh,'stem',(a,b,r,R,col,mat)=>{
        if(!on)return;
        if(Math.abs(r/R-.067/.399)<1e-8){
          const q=b.map((v,i)=>(v-.138*a[i])/.862);
          darts.push(q);
        }
        if(bird&&r===.039&&R===.007)beaks.push(b);
        if(bird&&r===.009&&R===.009)feet.push(a);
      });
      P.FIELD_ART.moving(mesh,id,floor,{t,player:site,work:job,progress});
      return {mesh,bed,jar,rain,pool,drops,ribbons,darts,glass,beaks,feet,source,target,sourceRange:{start:water,end:waterEnd}};
    };
    return {site,z,base,trace,frame};
  };
  return {w,s,state,floor,fixed,pits,set};
}
function fluid(context,ring,label){
  const {z,base,trace}=context;
  for(const [centre,point] of ring){
    const mid=[base[0]+.15*(point[0]-base[0]),base[1]+.15*(point[1]-base[1]),point[2]];
    const hit=trace(mid,point);
    // 只有陶缸内部的铜泵本来就应入水。泵的实体半径 .054，陶耳和桶箍都不得伸进水面。
    const pump=label==='水窖'&&hit?.k===12&&Math.hypot(hit.A[0]-base[0]+.32,hit.A[1]-base[1]-.174)<.05401;
    if(hit&&!pump)reject(label+' 水边碰到内壁以外的物件',{point,hit});
    const end=point.map((v,i)=>v+.018*(v-mid[i]));
    if(!trace(mid,end))reject(label+' 釉面与水边有缝',{mid,point});
  }
}
async function rainTest(){
  const {s,state,set,pits,floor}=await arch('jungle',2);
  assert.equal(pits.length,6);
  const r=stats.spring={pits,checks:0,faces:0,drops:0,dry:0,error:0,rayCount:0,clearance:Infinity};
  const saved={aquifer:s.aquifer,flow:s.margin.flow};
  for(let i=0;i<3;i++){
    const ctx=set(i),{base,frame,trace}=ctx;
    for(const mode of ['full','empty','recovery']){
      s.aquifer=mode==='empty'?0:mode==='recovery'?13:Math.max(24,saved.aquifer);
      s.margin.flow=mode==='empty'?1:mode==='full'?.987:.436;
      for(const notch of i?[1,2,3]:[1]){
        state.targets=[0,notch,notch];state.a=[1,notch,notch];
        for(let j=0;j<18;j++){
          mark=['jungle',mode,i,notch,j].join('/');
          const {mesh,bed,rain,drops,ribbons,source,target,sourceRange}=frame(.1093*j);
          r.checks++;
          if(mode==='empty'){
            if(source||target||rain.length||drops.length)reject('断水仍出水',rain.length);
            r.dry++;continue;
          }
          if(rain.length!==16)reject('受水桶没有水面',rain.length);
          if(!j)fluid(ctx,rain,'接雨桶');
          r.faces+=rain.length;
          if(!i)continue;
          if(!source||!target||ribbons.length!==8||!drops.length){
            reject('竹槽断流',{source,target,ribbons:ribbons.length,drops:drops.length});continue;
          }
          const stone=pits.find(p=>dist(p,target)<.015);
          if(!stone){reject('溪流落空',{source,target});continue;}
          r.error=Math.max(r.error,dist(stone,[target[0],target[1],target[2]-.023]));
          for(const p of [target,...bed]){
            const gap=p[2]-floor(p[0],p[1]);r.clearance=Math.min(r.clearance,gap);
            if(gap<.01)reject('石窝被地面吞没',{p,stone,gap});
          }
          const down=source[2]-target[2];
          if(down<=.25)reject('槽底倒坡或退水时落差不足',{source,target,down});
          const dx=target[0]-source[0],dy=target[1]-source[1],len=Math.hypot(dx,dy);
          const pos=(q,w)=>[source[0]+dx*q+dy*w/len,source[1]+dy*q-dx*w/len,
            source[2]-.004-(down-.004)*(.221*q+.779*q*q)];
          for(const drop of drops){
            const h=drop.p[2]-drop.h;
            if(h<stone[2])reject('水珠穿过窝底',drop);
            const q=((drop.p[0]-source[0])*dx+(drop.p[1]-source[1])*dy)/(len*len);
            const err=dist(drop.p,pos(q,0));if(err>1e-6)reject('水珠离开水舌',{drop,q,err});
            r.drops++;
          }
          const live=soup(mesh,base,'live');
          for(const w of [-.013,0,.013]){
            for(let k=0;k<7;k++){
              const a=pos(k/7,w),b=pos((k+1)/7,w);
              const collision=trace(a,b)||live(a,b,sourceRange);
              if(collision)reject('竹槽落水途中撞物',{a,b,collision});
              r.rayCount++;
            }
          }
        }
        if(i){
          state.a[i]=notch===1?2:1;
          const up=frame(.391);
          if(up.source||up.target)reject('错槽也在供水',{notch,i});
        }
      }
    }
  }
  assert(r.error<1e-6,'落水偏心 '+r.error);
}
async function tankTest(){
  const {s,set,state,w}=await arch('savanna',1);
  const ctx=set(0),r=stats.tank={levels:0,faces:0,stood:0,tastes:0,minFeet:Infinity,maxFeet:-Infinity};
  const full=s.pool;
  for(const k of [1,.945,.88,.81,.77,.723,.696,.677,.621,.572,.519,.495,.431,.371,.3,.16,0,1]){
    s.pool=k*full;
    mark='jar/'+k;
    const st=F.ecology('savanna').margin;
    const {jar}=ctx.frame(.857*k);
    if(st.storage===0&&jar.length||st.storage>0&&jar.length!==26)reject('水窖存量与水面不符',{storage:st.storage,n:jar.length});
    if(jar.length)fluid(ctx,jar,'水窖');
    r.faces+=jar.length;r.levels++;
  }
  const bird=set(1),q=s.margin;
  s.heat=20;s.grazer=.7;s.rain=0;
  for(const level of [0,.18,.193,.225,.31,.44,.63,.86,.935,1]){
    q.left=level;
    for(let i=0;i<30;i++){
      mark=['pool',level,i].join('/');
      const {pool,beaks,feet,mesh}=bird.frame(.193*i);
      if(!level&&pool.length)reject('干洼还在满水',pool.length);
      if(level<.19&&beaks.length)reject('幼鸟在干土饮水',level);
      for(const [x,y,z] of feet){
        // 投到正式石洼，而非把池沿当水平面。左右爪应确有承托。
        let lo=z-.55,hi=z+.36;
        const top=[x,y,z+.383];
        if(!bird.trace(top,[x,y,lo])){reject('鸟爪下方无承托',{x,y,z});continue;}
        for(let k=0;k<12;k++){
          const at=(lo+hi)/2;
          if(bird.trace(top,[x,y,at]))lo=at;else hi=at;
        }
        const gap=z-hi;
        r.minFeet=Math.min(r.minFeet,gap);r.maxFeet=Math.max(r.maxFeet,gap);r.stood++;
        if(gap<-.037||gap>.034)reject('鸟足未贴石沿',{x,y,z,gap});
      }
      if(beaks.length&&pool.length){
        const max=Math.max(...pool.flat().map(a=>a[2]));
        const beak=beaks[0];
        if(beak[2]<max+.006){
          const eye=[beak[0],beak[1],max+.013],target=[beak[0],beak[1],max-.019];
          const surface={p:pool.flat(2),m:new Uint8Array(pool.length*3)};
          if(!first(near(surface,eye,target,'pond'),eye,{at:target}))reject('喙尖错过水面',{beak,max});
          else r.tastes++;
        }
      }
    }
  }
  assert(r.stood&&r.tastes,'未撮到饮水动作');
}
async function basketTest(){
  const {w,state,set,fixed}=await arch('lake');
  const ctx=set(0),{base,site,trace}=ctx;
  const prepare=F.resolve(site,F.state('lake'),w.at(),1,F.ecology('lake'));
  assert.equal(prepare.s.load,2);
  const job={k:'field',id:'lake',site,a:state.a,load:state.load,after:prepare.s,dur:1680,t0:3220};
  const r=stats.nursery={frames:0,points:0,lowest:Infinity,transfer:[],cruise:Infinity};
  const spout=P.FIELD_ART.intake(site),old=[];
  for(let i=0;i<280;i++){
    const t=i<119?i/119:i<277?(i-119)*.00497:.352+.085*(i-277)-1e-8;
    mark=['basket',i,t.toFixed(5)].join('/');
    const {mesh,darts,glass}=ctx.frame(i<119?i*.217:3.22+t*1.68,i<119?null:job,t);
    const remain=i<119?3:[.352,.437,.522].filter(f=>t<f).length;
    if(darts.length!==remain)reject('闸内鱼苗交接重复或丢失',{t,remain,n:darts.length});
    if(i>=277)r.transfer.push(dist(darts[0],spout));
    for(let j=0;j<darts.length;j++){
      const at=darts[j];
      for(let l=j+1;l<darts.length;l++){
        const gap=dist(at,darts[l]);
        if(i<119)r.cruise=Math.min(r.cruise,gap);
        else r.lowest=Math.min(r.lowest,gap);
        if(gap<.109)reject('鱼苗互撞',{gap,at,b:darts[l]});
      }
      if(i===119||!j&&i>=277)old.length=0;
      const a=old[3-darts.length+j];
      if(a&&i<277){
        const collision=trace(a,at);
        if(collision)reject('游鱼穿过木槽壁',{a,at,collision});
        if(i>=119&&dist(a,at)>.041)reject('出水前瞬移',{a,at,gap:dist(a,at)});
      }
      old[3-darts.length+j]=at;
      r.points++;
    }
    r.frames++;
  }
  assert(r.transfer.every(d=>d<1e-5),'未到出水口便换到玩家手中水线');
}
(async()=>{
  await rainTest();await tankTest();await basketTest();
  stats.success=errors===0;
  if(errors&&!process.argv.includes('--report'))throw Error('发现 '+errors+' 处供水或生物贴合问题');
})().catch(e=>{stats.fatal=String(e);console.error(e);process.exitCode=1;})
.finally(()=>{
  fs.writeFileSync(path.join(out,'rills.json'),JSON.stringify(stats,null,2));
  console.log(JSON.stringify({...stats,spring:{...stats.spring,pits:stats.spring.pits?.length}}));
});
