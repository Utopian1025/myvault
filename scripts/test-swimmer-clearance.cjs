// node scripts/test-swimmer-clearance.cjs [sea,beach,lake,brook] [每秒帧数] [每条路线秒数]
// 原生玩家入口与静止机位见 test-shore-atlas、test-wildlands。此处只做连续几何与帧间姿态检验。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {diveIndex}=require('./test-wildlands.cjs');
const frame=vm.createContext({window:{},console,performance});
const PP=require('./load-landscapes.cjs')(frame),D=PP.DEST;
const source=name=>fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+name+'.js'),'utf8').replace(/\r\n/g,'\n');
vm.runInContext(source('aqua3d'),frame);
const build=require('./water-solids.cjs')(frame,source);
const points={
 sea:[[9.24,14.11,-2.31],[12.76,12.81,-.83],[10.42,11.22,-2.21],[9.68,9.69,-3.58],[9.47,7.15,-5.22],[9.27,5.03,-5.09]],
 beach:[[26,7.22,-2.417],[26,8.12,-.83],[26.14,6.86,-1.3],[25.85,5.18,-1.72],[25.5,3.38,-2.28],[26.25,7.41,-1.17]],
 lake:[[22,25.56,-2.68],[22,25,-2.36],[22.11,22.45,-3.86],[21.89,20.06,-5.13],[21.59,18.1,-4.42],[22.11,24.45,-2.91]],
 brook:[[22.69,26.96,-5.34],[22.25,25,-3.7],[19.33,22.3,-4.12],[24.94,22.09,-5.98],[27.56,24.21,-3.02],[29.34,25.17,-1.01]]
};

// --bay=0 到 3 复走南、西、北、东侧四处回游带，逐一经过鱼群和礁架。
const bay=process.argv.find(s=>s.startsWith('--bay='))?.slice(6);
if(bay!=null){
  const i=Number(bay);
  assert.ok(Number.isInteger(i)&&i>=0&&i<4);
  const batch=D.shoals('sea',11.57,'day','summer').filter(q=>q.school===3+i);
  assert.equal(batch.length,i===0?5:4);
  const routes=batch.map(p=>[p.u,p.v,p.z-.75]);
  const center=routes[0].map((_,j)=>routes.reduce((s,r)=>s+r[j],0)/routes.length);
  points.sea=[center,...routes,center];
  console.log('回游带',i,routes.length,center.map(v=>Number(v.toFixed(3))));
}
const K=2.83/1.155,near=.25/2.83,step=1/+(process.argv[3]||20),duration=+(process.argv[4]||24);
assert(step>0&&step<=.1&&duration>=12,'需要至少 10 帧每秒和 12 秒');
const round=x=>Math.round(x*1e4)/1e4;
function trial(id){
  const m=D.build(id,{season:'summer',snow:false}),water=D.B[id].wl,solid=build(m,id);
  PP.isle={aquaCollision:()=>solid};
  const probe=diveIndex(m,PP.g3.MAT.flat,water);
  const rows=[];
  for(const moving of [false,true]){
    let clips=0,unmoved=0,nearest=10,pair=10,peak=0,seen=0,hit=0,above=10,closest,issue,peakAt,peakTurn=0;
    const route=points[id].slice(1);route.push(...route.slice(1,-1).reverse());
    const legs=moving?4:points[id].length;
    for(let idx=0;idx<legs;idx++){
      const player={},prev=[];
      for(let i=0;i<duration/step;i++){
        const t=11.57+i*step;
        // 一段慢横穿和三种较快的逆向来回。起点错开，检验回头与近处连续两尾鱼的情形。
        const d=(i*step*(.57+.176*idx)+idx*.519)%route.length;
        const r=Math.floor(d),from=route[r],to=route[(r+1)%route.length];
        const [u,v,z]=moving?from.map((x,j)=>x+(to[j]-x)*(d-r)):points[id][idx];
        Object.assign(player,{u,v,z});
        const batch=D.shoals(id,t,'day','summer',player),base=D.shoals(id,t,'day','summer');
        assert.equal(batch.length,base.length,'泳者接近不应删鱼 '+id);
        if(i===0&&idx===0){
          const draw=D.dyn(id,{t,phase:'day',season:'summer',schoolGPU:true,player}).school;
          for(const a of batch){
            const found=draw.find(b=>b.id===a.species&&b.u===a.u&&b.v===a.v&&b.z===a.z);
            assert.ok(found&&found.pose.lod===1&&a.yaw===found.yaw,'实际绘制未采用避让姿态 '+id+' '+a.species);
          }
        }
        for(const [k,a]of batch.entries()){
          seen++;
          const old=prev[k],L=a.size;
          if(old){
            const speed=Math.hypot(old.u-a.u,old.v-a.v,(old.z-a.z)/K)/step;
            if(speed>peak){peak=speed;peakAt={idx,t:round(t),species:a.species};}
            const turn=a.yaw-old.yaw;
            peakTurn=Math.max(peakTurn,Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn))),Math.abs(a.pitch-old.pitch));
          }
          prev[k]=a;
          for(let j=0;j<k;j++){
            const b=batch[j];
            pair=Math.min(pair,Math.hypot(b.u-a.u,b.v-a.v,(b.z-a.z)/K)-.5*(L+b.size));
          }
          const estimate=(p,geometry)=>{
            const c=Math.cos(p.pitch),s=Math.sin(p.pitch);
            let margin=10;
            for(const [offset,radius]of [[-.327,.096],[0,.194],[.327,.147]]){
              const x=p.u+offset*c*L*Math.cos(p.yaw),y=p.v+offset*c*L*Math.sin(p.yaw),h=p.z/K+offset*s*L;
              const range=Math.hypot(x-u,y-v,h-(z+.75)/K)-radius*L;
              margin=Math.min(margin,range);
              if(!geometry)continue;
              above=Math.min(above,(water/K-h)-radius*L);
              const hard=probe(x,y,h,radius*L);
              if(hard){hit++;issue||={idx,t,p,offset,hard};}
            }
            return margin;
          };
          const gap=estimate(a,true);
          if(estimate(base[k],false)<near)unmoved++;
          if(gap<near)clips++;
          if(gap<nearest){nearest=gap;closest={idx,t:round(t),species:a.species};}
        }
      }
    }
    rows.push({id,moving,legs,seen,unmoved,clips,nearest:round(nearest),pair:round(pair),peak:round(peak),turn:round(peakTurn),
      above:round(above),hit,closest,peakAt,issue});
  }
  console.log(JSON.stringify(rows));
  return rows;
}
const rows=(process.argv[2]||'sea,beach,lake,brook').split(',').flatMap(trial);
assert(rows.every(q=>q.seen>1000&&q.clips===0&&q.pair>=0&&q.above>0&&!q.hit&&q.peak<3.3&&q.turn<.43),
  '贴近近裁面、碰撞、越出水面或转向不连续');
console.log('游泳避让通过',JSON.stringify({step,duration,seen:rows.reduce((sum,q)=>sum+q.seen,0)}));
