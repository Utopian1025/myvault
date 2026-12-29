// 桌宠停在指针边回应时，实际落色离下一次点击还有多少余地。
// node scripts/test-mini-pointer-edge.cjs 证据目录 [物种,...] [--fine] [--coats]
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const G={isle:false,save:{settings:{mode:'mini'}}};
const P={G};global.window={PP:P};
for(const name of ['data','sprites','beasts'])require('../renderer/js/'+name);
const SPR=P.SPR,out=process.argv[2],fine=process.argv.includes('--fine'),coats=process.argv.includes('--coats');
const ids=process.argv[3]&&!process.argv[3].startsWith('-')?process.argv[3].split(','):Object.keys(P.SPECIES);
const report={painted:0,points:0,ids:{},overlap:[]};
for(const id of ids){
  const kind=SPR.greets(id);
  assert(kind,'没有靠近回应 '+id);
  const r=report.ids[id]={cover:0,max:0,nearest:Infinity};
  const palette=SPR.PAL[id];
  for(const coat of coats?[...Object.keys(palette),'custom']:Object.keys(palette).slice(0,1)){
    const pal=coat==='custom'?SPR.customPal(id,{base:'#936449',stripe:'#4d3c43',belly:'#f9ddc5'}):palette[coat];
    const min=kind===1?15.36:16.72;
    const contact=(high,side,t,near)=>({side,high,t,x:Math.min(12.91,near-5.19),y:Math.min(22.45,Math.max(18.46,30.5-high))});
    for(const side of [-1,1])for(const high of fine?[6,8,10,11,13,15,17,19,21,23]:[6,10,13,17,23]){
      const steps=fine?24:12;
      for(let i=0;i<=steps;i++){
        const t=i/steps,tilt=high>17?-1:high<12?1:0;
        const b=SPR.drawPet({species:id,pal,coatKey:coat,custom:coat==='custom',facing:side,eyes:'open',mouth:'w',look:[side,tilt],
          t:4.28+t,headX:side,headY:tilt,anim:'idle',miniDetail:true,greeting:contact(high,side,t,min)}).fine;
        report.painted++;
        const poses=fine?[.002,.251,.499,.501,.786,.998]:[.004,.5,.996];
        // 原点在逻辑 x=16、y=31，桌面按屏幕像素中心命中，包括奇数倍的采样偏置。
        for(const s of [1,2,3,4])for(const dx of poses)for(const dy of poses){
          const shift=s%2?1/16:0;
          const v=Math.floor((Math.floor(dy-high*s)+.5-Math.round(dy-31*s)-shift)*2/s);
          const span=Math.min(19.5,min+2.27);
          for(let near=min;near<=span;near+=.5){
            const u=Math.floor((Math.floor(dx+side*near*s)+.5-Math.round(dx-16*s)-shift)*2/s);
            report.points++;
            if(b.get(u,v)){
              r.cover++;
              if(near>r.max){
                r.max=near;r.frame=[coat,side,high,t,s,dx,dy,u,v];
              }
              r.nearest=Math.min(r.nearest,near);
            }
          }
        }
      }
    }
  }
  if(r.cover)report.overlap.push([id,r.cover,r.max,...r.frame]);
}
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'edges.json'),JSON.stringify(report));}
console.log(JSON.stringify({painted:report.painted,points:report.points,overlap:report.overlap.slice(0,28)}));
if(report.overlap.length)process.exitCode=1;
