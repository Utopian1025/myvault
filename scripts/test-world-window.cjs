// 边、角、移动、旧档及屏幕缩小恢复均走正式的布局函数。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const window={PP:{G:{}},addEventListener(){}};
vm.runInNewContext(fs.readFileSync('renderer/js/worldWindow.js','utf8'),{window});
const {resize,shape}=window.PP.WORLD_WINDOW;
let checked=0;
const grid=[[144,128],[240,240],[317,579],[617,380],[980,617],[1536,825],[3290,1840],[3440,1330],[1522,540]];
function inspect(box,W,H,type){
  assert.equal(box.type,type);assert.ok(box.x>=0&&box.y>=0);
  assert.equal(box.w,box.h);assert.equal(box.w,box.size);
  assert.ok(box.size>=Math.min(W,H,type==='world'?240:156));
  assert.ok(box.x+box.w<=W&&box.y+box.h<=H);
  ++checked;
}
for(const [W,H] of grid)for(const type of ['world','planet']){
  for(const stored of [null,{x0:.05,x1:.72,y0:.42,y1:.87},{size:Infinity,cx:NaN,cy:0},
      {size:330,cx:.765,cy:.2},{size:1e9,cx:-4,cy:808},{size:274,cx:.34,cy:.81}]){
    const box=shape(type,W,H,stored);
    inspect(box,W,H,type);
    for(const edge of ['n','ne','e','se','s','sw','w','nw','move']){
      for(const dx of [-5333,-187,-11,0,15,226,4804])for(const dy of [-6117,-217,-21,0,11,73,5258]){
        const next=resize(box,edge,dx,dy,W,H),live=shape(type,W,H,next);
        inspect(live,W,H,type);
        for(const [w,h] of grid)inspect(shape(type,w,h,next),w,h,type);
        if(edge==='move')assert.equal(live.size,box.size);
        else{
          if(edge.includes('n'))assert.equal(live.y+live.h,box.y+box.h);
          if(edge.includes('s'))assert.equal(live.y,box.y);
          if(edge.includes('w'))assert.equal(live.x+live.w,box.x+box.w);
          if(edge.includes('e'))assert.equal(live.x,box.x);
        }
      }
    }
  }
}
console.log({checked,grids:grid.length});
