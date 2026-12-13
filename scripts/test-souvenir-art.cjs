// 使用真实资产、深度和着色器材质预览，确保 21 件手作都有图、有面、脚底落地、拾取正确。
const {runPlaytest}=require('./playtest-browser.cjs'),fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/souvenirs');
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const {photos,stats}=await page.evaluate(()=>{
    const all=PP.ATELIER.collect('castle').map(s=>s.name).filter(n=>n.startsWith('castle_'));
    if(new Set(all).size!==21)throw Error('灯具缺失');
    const stats={};
    for(const name of all){
      const s=new PP.g3.Mesh();s.pk(75);PP.ATELIER.draw(s,name,0,0,0);
      if(!s.p.length||s.p.length!==s.n.length||!s.p.every(Number.isFinite)||!s.m.every(v=>Math.floor(v/32)===75))throw Error('属性损坏 '+name);
      const z=s.p.filter((v,i)=>i%3===2),r=Math.max(...z.map((v,i)=>Math.hypot(s.p[i*3],s.p[i*3+1]))),low=Math.min(...z),high=Math.max(...z);
      if(low<-.09||low>.09||high>8||high<4||r>1.15)throw Error('边界 '+JSON.stringify({name,r,low,high}));
      stats[name]={low,high,r,triangles:z.length/3};
    }
    const photos=[];
    for(const yaw of [2.89,1.91]){
      const grid=document.createElement('canvas');grid.width=7*172;grid.height=3*253;const c=grid.getContext('2d');
      c.fillStyle='#1e393b';c.fillRect(0,0,grid.width,grid.height);
      for(const [i,name]of all.entries()){
        const x=i%7*172,y=Math.floor(i/7)*253;c.fillStyle='#faf5e8';c.fillRect(x+1,y+1,170,251);
        const cv=PP.ATELIER.card(name,344,461,{yaw,pitch:.185});
        c.drawImage(cv,x,y,172,231);c.font='13px sans-serif';c.fillStyle='#224846';c.textAlign='center';
        c.fillText(PP.SOUVENIR?.catalog().find(k=>k.place===name.slice(7))?.name||name.slice(7),x+86,y+231);
      }
      photos.push(grid.toDataURL('image/png').split(',')[1]);
    }
    return {photos,stats};
  });
  photos.forEach((data,i)=>fs.writeFileSync(path.join(out,'gallery'+i+'.png'),Buffer.from(data,'base64')));
  fs.writeFileSync(path.join(out,'model.json'),JSON.stringify(stats,null,2));
  return {pieces:Object.keys(stats).length,triangles:Object.values(stats).reduce((s,v)=>s+v.triangles,0)};
},{nativeGPU:true,setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1;});
