// node scripts/test-tidewater-mirror.cjs 图片目录 [--strict]
// 输入是同一设备、时刻、场景脚本、镜头下拍摄的三张图。见 test-tidewater-view.cjs 的 --against 和 --detail。
// 取更细的 768 × 480 镜面为数值参照，不能凭差值判断美术好坏、实际帧率或正常游戏时的流畅度。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {PNG}=require('pngjs');
require('node:os').setPriority(16);
const dir=process.argv[2];
if(!dir)throw Error('请给出含三组截图和 report.json 的目录');
const source=JSON.parse(fs.readFileSync(path.join(dir,'report.json'),'utf8'));
const {sizes,frames,w,h,driver}=source;
const at=name=>PNG.sync.read(fs.readFileSync(path.join(dir,name+'.png')));
const total=()=>({visible:0,changed:0,finer:0,coarser:0,current:0,reference:0});
const measure=({visible,changed,finer,coarser,current,reference})=>{
  const prior=Math.sqrt(reference/(3*changed||1)),now=Math.sqrt(current/(3*changed||1));
  return {visible,changed,finer,coarser,current:now,reference:prior,
    improvement:prior>0?1-now/prior:null};
};
const all=total(),table=[];
assert(sizes.length===3&&new Set(sizes.map(([w,h])=>w+'x'+h)).size===3,'三组镜面尺寸必须不同');
for(const {key,door,weather} of frames){
  const [a,b,c]=['','ref-','detail-'].map(prefix=>{
    const p=at(prefix+key);
    assert(p.width===w&&p.height===h,'画幅不同 '+key);
    return p.data;
  });
  const m=total();
  for(let i=0;i<a.length;i+=4){
    // 保留三张图中任一颜色分量发生变化的所有可见像素。三者完全相同的区域不稀释差值。
    if(Math.min(a[i+3],b[i+3],c[i+3])<249)continue;
    m.visible++;
    let x=0,y=0;
    for(let k=i;k<i+3;k++){
      x+=(a[k]-c[k])**2;
      y+=(b[k]-c[k])**2;
    }
    if(x+y===0)continue;
    m.changed++;
    m.current+=x;m.reference+=y;
    if(x<y)m.finer++;
    else if(x>y)m.coarser++;
  }
  assert(m.visible>w*h*.73,'可见画幅太小 '+key);
  for(const p of Object.keys(m))all[p]+=m[p];
  table.push({key,door,weather,...measure(m)});
}
const budget=(source.comparison||[]).map(({key,frames,current,reference,delta,refresh})=>({key,frames,current,reference,delta,refresh}));
const result={driver,sizes,w,h,summary:measure(all),frames:table,budget};
fs.writeFileSync(path.join(dir,'mirror.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result.summary));
console.table(table.map(t=>[t.key,t.changed,t.current.toFixed(3),t.reference.toFixed(3),(t.improvement??0).toFixed(4)]));
console.table(budget);
assert(all.changed>0,'没有发现不同分辨率的像素差异，请检查设备与脚本');
if(process.argv.includes('--strict')){
  assert(result.summary.improvement>0,'与高分辨率参照的总误差没有下降');
  assert(table.filter(t=>t.improvement>0).length>table.length/2,'改善只集中在极少数帧');
}
