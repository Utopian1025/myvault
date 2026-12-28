'use strict';
// 测玩家看得到的位置。地图是画布，教学纸签和伙伴状态是 DOM，三个边界必须使用相同的屏幕坐标。
const assert=require('node:assert/strict');
module.exports=async(page,label,{map=false,walk=false}={})=>{
  await page.waitForFunction(map=>!!document.querySelector('.walk-card:not([hidden])')&&
    (!map||PP.isle.fpDebug.mapState()?.frame),map,{timeout:14000});
  const a=await page.evaluate(async({label,map,walk})=>{
    for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);
    const rect=node=>{
      if(!node||!node.offsetWidth||getComputedStyle(node).visibility!=='visible'||+getComputedStyle(node).opacity===0)return null;
      const r=node.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];
    };
    const {vx0:x,vy0:y,vw:w,vh:h}=PP.isle.rect(),card=rect(document.querySelector('.walk-card:not([hidden])'));
    const status=rect(document.querySelector('.traveler-seal')),layer=PP.isle.fpDebug.mapState()?.frame;
    const guide=walk?null:PP.GUIDE.region();
    const target=rect(document.querySelector('.dg-target'));
    const frame=layer&&[layer[0],layer[1],layer[0]+layer[2],layer[1]+layer[3]];
    const inside=r=>!!r&&r[0]>=x-1&&r[1]>=y-1&&r[2]<=x+w+1&&r[3]<=y+h+1;
    const gap=r=>r&&card&&Math.max(r[0]-card[2],r[1]-card[3],card[0]-r[2],card[1]-r[3]);
    const camera=PP.isle.fpDebug.cam();
    return {label,window:[x,y,w,h],place:PP.isle.dest(),third:camera.third,card,status,frame,target,
      cached:walk||!!(guide&&card&&Math.abs(guide.top-card[1])<1&&Math.abs(guide.left-card[0])<1),
      inside:inside(card)&&inside(map?frame:status),gap:gap(map?frame:status)};
  },{label,map,walk});
  assert(a.inside&&a.cached&&Number.isFinite(a.gap)&&a.gap>=2,JSON.stringify(a));
  return a;
};
