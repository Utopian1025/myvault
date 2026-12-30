// node scripts/test-water-bed.cjs [brook,lake,sea]
// 用水晶球实际上传的高程图重建水下三角面。普通网格顶点作基准，仅记录离泥面很近的枝叶和卵石。
'use strict';
const assert=require('node:assert/strict');
const {P,context,load}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);load('js/crystal');
const D=P.DEST;
let chart;
const gl={
  createTexture:()=>({}),canvas:{addEventListener(){}},bindTexture(){},texParameteri(){},
  texImage2D(...args){chart=args.at(-1).slice();}
};
for(const id of (process.argv[2]||'brook,lake,sea').split(',')){
  const scene=D.build(id,{season:'spring',snow:false,furn:[],finishes:{},deco:[]});
  const grid=new Float64Array(4096);
  for(let i=0;i<4096;i++)grid[i]=D.surfZ(id,i%64-8,Math.floor(i/64)-8);
  P.CRYSTAL.depths(gl,id);
  assert.equal(chart.length,4096*4);
  const uploaded=i=>(chart[i*4]*256+chart[i*4+1])/1024-32;
  let samples=0,peak=0,before=0,large=0,sunk=0;
  // 可潜水的目的地单独组织水下批次。浅水、港湾随整岛提交，取同一近底窗口。
  const ranges=scene.globeLayers?.wet??[[0,-1]];
  for(let [first,end,layer]of ranges){
    if(layer===5)continue;
    if(end===-1)end=scene.w.length;
    for(let i=first;i<end;i++){
      const [x,y,z]=[scene.p[3*i],scene.p[3*i+1],scene.p[3*i+2]];
      if(z>D.B[id].wl-.117||x< -8||x>=55||y< -8||y>=55)continue;
      const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
      const k=u+8+64*(v+8),side=k+(a>b?1:64);
      const bed=id==='brook'?P.BROOK.floor(x,y):
        (1-Math.max(a,b))*grid[k]+Math.min(a,b)*grid[k+65]+Math.abs(a-b)*grid[side];
      if(z-bed<-.09||z-bed>.15)continue;
      const low=Math.min(a,b),high=Math.max(a,b);
      const next=(1-high)*uploaded(k)+low*uploaded(k+65)+(high-low)*uploaded(side);
      const linear=(1-b)*((1-a)*grid[k]+a*grid[k+1])+b*((1-a)*grid[k+64]+a*grid[k+65]);
      if(Math.abs(linear-bed)>.03)large++;
      if(z>=bed&&linear-z>.001)sunk++;
      before=Math.max(before,Math.abs(linear-bed));
      peak=Math.max(peak,Math.abs(next-bed));samples++;
    }
  }
  console.log(JSON.stringify({id,samples,large,sunk,before,peak}));
  assert(samples>1000&&peak<.00049,id+' 近底误差超过半个高程单位');
}
