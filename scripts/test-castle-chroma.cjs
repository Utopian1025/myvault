// B9 图像核对。读取两次拍摄的原始 PNG 与 tour.json，不处理、重采样或裁剪图片。
// node scripts/test-castle-chroma.cjs <before> <after> [output.json]
// 依赖仅供验收的 pngjs，不随桌宠打包。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {PNG}=require('pngjs');
const dirs=process.argv.slice(2,4);
assert.equal(dirs.length,2,'请传入两次拍摄目录');
const tours=dirs.map(d=>JSON.parse(fs.readFileSync(path.join(d,'tour.json'),'utf8')));
for(const k of ['phase','season'])assert.equal(tours[0][k],tours[1][k],k+' 不同');
assert.deepEqual(tours[0].frames.map(v=>v.name).sort(),tours[1].frames.map(v=>v.name).sort(),'镜头缺失');
const empty=()=>({pixels:0,high:0,white:0,glare:0,luma:0});
function count(file){
  const {width,height,data}=PNG.sync.read(fs.readFileSync(file)),s=empty();
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<128)continue;
    const r=data[i],g=data[i+1],b=data[i+2];
    const peak=Math.max(r,g,b),y=.2126*r+.7152*g+.0722*b;
    s.pixels++;
    if(peak>=150&&peak-Math.min(r,g,b)>=90)s.high++;
    if(y>=224)s.white++;
    if(y>=240)s.glare++;
    s.luma+=y;
  }
  assert(s.pixels>0,file+' 为空');
  return {width,height,s};
}
const round=x=>Number(x.toFixed(4));
function area(s){
  const pct=k=>round(100*s[k]/s.pixels);
  return {pixels:s.pixels,high:pct('high'),Y224:pct('white'),Y240:pct('glare'),Yavg:round(s.luma/s.pixels)};
}
const raw={},frames=[];
const fields=['u','v','z','yaw','pitch','lv'];
for(const {name,pos} of tours[0].frames){
  const to=tours[1].frames.find(x=>x.name===name);
  assert.equal(!!pos,!!to.pos,name+' 机位记录缺失');
  const changed=fields.filter(k=>Math.abs((pos?.[k]??0)-(to.pos?.[k]??0))>.0005);
  const [a,b]=dirs.map(d=>count(path.join(d,name+'.png')));
  assert.equal(a.width,b.width,name+' 宽度变化');
  assert.equal(a.height,b.height,name+' 高度变化');
  const role= /^isle/.test(name)?'全岛':/^floor/.test(name)?'剖层':/^fp-hut/.test(name)?'凸窗':
    /^fp-(?!dock|stairs|canopy|porch)/.test(name)?'室内':'行走';
  const groups=['合计',role];
  if(pos&&!changed.length)groups.push('同机位');
  for(const group of groups){
    const box=raw[group]??={count:0,before:empty(),after:empty()};
    box.count++;
    for(const k of Object.keys(a.s)){box.before[k]+=a.s[k];box.after[k]+=b.s[k];}
  }
  frames.push({name,role,changed,before:area(a.s),after:area(b.s)});
}
const groups=Object.fromEntries(Object.entries(raw).map(([k,s])=>[k,{count:s.count,before:area(s.before),after:area(s.after)}]));
const result={dirs,phase:tours[0].phase,season:tours[0].season,groups,frames};
const file=process.argv[4]||path.join(dirs[1],'chroma.json');
fs.writeFileSync(file,JSON.stringify(result,null,2));
console.log(JSON.stringify({file,n:frames.length,groups,moved:frames.filter(f=>f.changed.length).map(f=>f.name)},null,2));
