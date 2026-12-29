// node scripts/test-beaker-fluid.cjs 报告目录 [物种，英文逗号分隔] [每秒抽样] [--survey]
// 读实物杯内外壁和提交给绘制的饮料网格。口沿用分面支撑，不能用中心高度或包围盒代替。
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {pet,make,P}=require('./inspect-traveler.cjs')();
const [out,ids='tiger,snowleopard,camel',fps='12']=process.argv.slice(2).filter(k=>!k.startsWith('--'));
assert(out&&+fps>0);fs.mkdirSync(out,{recursive:true});
const episodes=ids==='all'?Object.keys(P.SPECIES).filter(k=>P.SPR.PAL[k]&&P.SPECIES[k].coats?.length):ids.split(',');
const summary={episodes,frames:0,checks:0,heightRange:0,inside:0,outside:0,above:0,lips:{},leak:0,breach:0,upslope:0,samples:[]};
const pos=({p,r,k},[x,y,z])=>[0,1,2].map(i=>p[i]+k*(x*r[i]+y*r[i+3]+z*r[i+6]));
const local=({p,r,k},q)=>[0,3,6].map(i=>(r[i]*(q[0]-p[0])+r[i+1]*(q[1]-p[1])+r[i+2]*(q[2]-p[2]))/k);
const point=(q,i)=>[q.P[3*i],q.P[3*i+1],q.P[3*i+2]];
const wall=(a,i,n=32)=>{const [x,y,z]=point(a,1+n*i);return [y,Math.hypot(x,z)];};
const trace=(rings,y)=>{
  let j=0;
  while(j<rings.length-2&&y>rings[j+1][0])j++;
  const [lo,r]=rings[j],[hi,s]=rings[j+1],f=Math.min(1,Math.max(0,(y-lo)/(hi-lo)));
  return r+(s-r)*f;
};
const radial=(x,z,n=32)=>{
  const a=Math.atan2(z,x),span=Math.PI*2/n;
  return Math.hypot(x,z)*Math.cos((Math.floor(a/span)+.5)*span-a)/Math.cos(span*.5);
};
// 两端帽都要实际落在外胎内。逐个耳根顶点检验内缘和外壁间的最薄余量。
function inspectHandles(mesh,inside,outside){
  const record={inner:Infinity,joins:[],points:0,bad:0};
  const start=2+14*32,size=2+14*10;
  for(let k=0;k<2;k++){
    const a=start+k*size;
    for(let j=0;j<size;j++){
      const [x,y,z]=point(mesh,a+j),r=radial(x,z),space=r-trace(inside,y);
      record.inner=Math.min(record.inner,space);
      record.points++;
      if(!(space>.001))record.bad++;
      if(j===10||j===size-11){
        assert(Math.abs(z)<1e-7&&x*(k?1:-1)>.385,'杯耳中心未在同平面');
        record.joins.push(trace(outside,y)-r);
      }
    }
  }
  return record;
}
const views=new Map();
const plate=(sp,dish,time,half=false)=>{
  const h={kind:'dine',dish:'d_'+dish,meal:true,half,pickled:false,t:time+2,time,yaw:0,pitch:-.353,contact:time>=.891,state:'bite'};
  const actor=make({p:pet(sp),hearth:h,yaw:0,pitch:-.353},{t:time+2});
  const [cup,fluid]=actor.objects;
  summary.frames++;
  assert.equal(cup?.key,'beaker');
  if(!process.argv.includes('--survey')){
    if(!h.half||time<=1.045)assert(fluid,'结算前或吞咽中仍应有液体');
    if(h.half&&time>=1.052)assert(!fluid,'最后一口后杯中应当空掉');
  }
  if(!fluid)return;
  const m=cup.shape,C=cup.transform;
  if(!views.has(m)){
    const outside=Array.from({length:10},(_,i)=>wall(m,i)),inside=[13,12,11,10].map(i=>wall(m,i));
    if(summary.shell==null){summary.shell={outside,inside};summary.handle=inspectHandles(m,inside,outside);}
    views.set(m,{outside,inside});
  }
  const {outside,inside}=views.get(m);
  let leak=-1,breach=-1,below=0,above=-1,lo=Infinity,hi=-Infinity,big;
  // 饮面顶圈从实际网格取值。果肉、泡沫也不能越过厚壁或穿过杯唇。
  const surface=fluid.surfaceCount||28;
  for(const {shape:f,transform:T,key} of actor.objects.slice(1))for(let i=0;i<f.P.length/3;i++){
    const world=pos(T,point(f,i)),q=local(C,world),[x,y,z]=q;
    assert(q.every(Number.isFinite));
    if(key==='beaker-liquid'||!key?.startsWith('afloat/')&&i>=1+surface&&i<=surface*2){
      hi=Math.max(hi,world[1]);lo=Math.min(lo,world[1]);
    }
    const r=radial(x,z);
    const outR=r-trace(outside,y),inR=r-trace(inside,y);
    if(outR>leak)big={i,q};
    leak=Math.max(outR,leak);breach=Math.max(inR,breach);
    above=Math.max(y-.50,above);below=Math.max(-.385-y,below);
    summary.checks++;
  }
  const tilt=hi-lo;
  summary.inside=Math.max(breach,summary.inside);
  summary.outside=Math.max(leak,summary.outside);
  summary.above=Math.max(above,summary.above);
  summary.heightRange=Math.max(tilt,summary.heightRange);
  if(leak>1e-4)summary.leak++;
  if(breach>.004)summary.breach++;
  if(tilt>1e-4)summary.upslope++;
  const label=dish+'/'+Number(half);
  // 舌尖接触前，液面应抵住下唇侧的杯沿。以重力方向的最低一段为准。
  if(time>.869&&time<.891){
    const rim=Math.min(...Array.from({length:32},(_,j)=>pos(C,point(m,1+32*10+j))[1]));
    summary.lips[label]=Math.max(Math.max(0,rim-hi),summary.lips[label]||0);
  }
  if((leak>1e-4||breach>.004||tilt>1e-4||above>.001||below>.001)&&summary.samples.length<6)
    summary.samples.push({sp,dish,time,half,leak,breach,tilt,above,below,big});
};
const times=new Set([.823,1,1.011,1.028,1.043,1.052,.341,.395,.544,.65,.787,.876,.884,.890,.891,.902,1.132,1.33]);
for(let j=0;j<1.46*(+fps);j++)times.add(j/+fps);
for(const sp of episodes)for(const dish of ['applejuice','grapejuice','lavendertea','melonslush'])for(const half of [false,true])for(const t of [...times].sort((a,b)=>a-b))plate(sp,dish,t,half);
fs.writeFileSync(path.join(out,'beaker.json'),JSON.stringify(summary,null,2)+'\n');
const {shell,samples,...stat}=summary;console.log(JSON.stringify({...stat,episodes:episodes.length}));
if(!process.argv.includes('--survey')){
  assert.equal(summary.handle.bad,0,'杯耳切进内壁');
  assert(summary.handle.joins.length===4&&summary.handle.joins.every(depth=>depth>.001),'杯耳并未接入外胎');
  assert.equal(summary.leak,0,'杯外出液');
  assert.equal(summary.breach,0,'杯内壁穿料');
  assert.equal(summary.upslope,0,'液面失平');
  assert.equal(samples.length,0,'有液面或配料超出杯口');
  assert(Object.keys(summary.lips).length===8&&Object.values(summary.lips).every(q=>q<.014),'未能喝到杯沿');
}
