// 只读检测。正式绘制保留材质共边索引，不能假定眼环各点会连续排在数组里。
// 为每一层 P 记录生成时的引用，等焊接、着色完成后把原始位置映射回实装顶点。
// 测试内存里打开一次，避免正式脚本和 Worker 在正常游玩时额外保留记录。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=function gauge({path:input=path.join(__dirname,'../renderer/js/pets3dm.js')}={}){
  const source=fs.readFileSync(input,'utf8');
  const probe=source
    .replace('const m=28,center=pin(cx,cy,mix(pupil,sky,.013));',
      '$& const mark={center,side,rings:[]}; (t.watchEyes??=[]).push(mark);')
    .replace('else for(let j=0;j<m;j++)g.triangle(center,row[(j+1)%m],row[j]);',
      '$& mark.rings.push(row);')
    .replace('const result={t:packed,zmax,',
      'if(t.watchEyes){ const idx=v=>t.P.indexOf(v.p); packed.watchEyes=t.watchEyes.map(({center,side,rings})=>({center:idx(center),side,rings:rings.map(row=>row.map(idx))})); } $&')
    .replace('if(!m.capturePet?.(t,posedP,posedN,pk)){',
      'if(p.wild&&window.eyeGauge)window.eyeGauge(t,posedP,{u,v,z,yaw,height,t:p.t,anim:p.anim,watch:p.watch,sp:p.d.species}); $&');
  for(const key of ['packed.watchEyes','window.eyeGauge(t','t.watchEyes??=','mark.rings.push(row)'])
    assert(probe.includes(key),'正式眼窝生成器有变，请核查取样点。'+key);
  return probe;
};
