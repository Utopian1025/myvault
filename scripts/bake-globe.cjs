// 航海仪的珐琅配色。与旅行手册共享大陆和气候来源，预采样以免第一次靠近时在主线程计算一万次。
'use strict';
const fs=require('node:fs'),path=require('node:path');
global.window={PP:{}};
require('../renderer/js/dio.js');
require('../renderer/js/globe.js');
const {biome}=window.PP.GLOBE,w=144,h=72;
const palette=[],rows=[];
for(let y=0;y<=h;y++){
  let row='';
  for(let x=0;x<w;x++){
    const color=biome(x/w*360-180,90-y/h*180);
    if(!palette.includes(color))palette.push(color);
    row+=String.fromCharCode(65+palette.indexOf(color));
  }
  rows.push(row);
}
if(palette.length>26)throw Error('地球釉色表需要扩容');
const code='// 由 scripts/bake-globe.cjs 生成\nwindow.PP.ORB_TINT='+JSON.stringify({palette,rows},null,2)+';\n';
const file=path.join(__dirname,'../renderer/art/meshes/terrestrial.js');
if(process.argv.includes('--check')){
  if(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')!==code)throw Error('需重烘地球仪配色');
}else fs.writeFileSync(file,code);
console.log({colors:palette.length,w,h,chars:code.length});
