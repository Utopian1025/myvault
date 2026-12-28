// 对实拍分色取样，不改原图。先用 test-desktop-art.cjs 获取一致的机位，再按场景分组。
// node scripts/test-b9-pixel-colors.cjs <实拍目录> [<基准实拍目录>]
// pngjs 只用于离线验收，运行时与安装包均无需它。
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {PNG} = require('pngjs');
const current = process.argv[2], before = process.argv[3];
if (!current) throw new Error('请指定实拍图目录');
const pct = (v,n) => Math.round(1e4*v/n)/100;
function measure(dir, name) {
  const file = path.join(dir, name+'.png');
  const data = PNG.sync.read(fs.readFileSync(file)).data;
  let n=0,accent=0,light=0,white=0,total=0,chroma=0;
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<128)continue;
    const r=data[i],g=data[i+1],b=data[i+2],high=Math.max(r,g,b),delta=high-Math.min(r,g,b);
    const y=(2126*r+7152*g+722*b)/10000;
    n++;
    total+=y;
    chroma+=delta;
    if(high>=150&&delta>=90)accent++;
    if(y>=224)light++;
    if(y>=240)white++;
  }
  if(n<512)throw Error(name+' 无有效主体');
  return {pixels:n,chroma:+(chroma/n).toFixed(2),meanY:+(total/n).toFixed(2),accent:pct(accent,n),light:pct(light,n),white:pct(white,n)};
}
function survey(dir) {
  const rows=JSON.parse(fs.readFileSync(path.join(dir,'metrics.json'),'utf8')).rows;
  return rows.map(({name,scene})=>{
    const group = name.startsWith('home-')?'room':name===scene?'day':
      name===scene+'-night'?'night':name.endsWith('-small')?'narrow':
      /-(winter|spring|autumn)$/.test(name)?'season':'weather';
    return {name,group,...measure(dir,name)};
  });
}
function summary(rows) {
  const result={};
  for(const group of new Set(rows.map(q=>q.group))){
    const data=rows.filter(q=>q.group===group);
    const out=result[group]={count:data.length};
    for(const key of ['chroma','meanY','accent','light','white']){
      out[key]=+(data.reduce((a,q)=>a+q[key],0)/data.length).toFixed(2);
      const peak=data.reduce((a,q)=>a[key]>q[key]?a:q);
      if(['accent','light','white'].includes(key))out[key+'Peak']=[peak.name,peak[key]];
    }
  }
  return result;
}
const rows=survey(current),reference=before?survey(before):[];
const comparable=reference.filter(a=>rows.some(b=>a.name===b.name));
const result={rules:{alpha:'>=128',accent:'max(RGB) >=150 and max(RGB)-min(RGB) >=90',light:'Yprime >=224',white:'Yprime >=240',luma:'0.2126 R + 0.7152 G + 0.0722 B, unlinearized',ratio:'percent of visible pixels, arithmetic mean of scene percentages'},
  summary:summary(rows),before:summary(comparable),rows:rows.map(row=>({...row,before:comparable.find(q=>q.name===row.name)}))};
fs.writeFileSync(path.join(current,'palette.json'),JSON.stringify(result,null,2)+'\n');
console.table(Object.entries(result.summary).map(([key,q])=>({group:key,...q})));
if(comparable.length)console.table(Object.entries(result.before).map(([key,q])=>({group:key,...q})));
