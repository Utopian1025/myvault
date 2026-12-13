// node scripts/test-fauna-pose-cost.cjs <证据目录>
// 用正式页面的 JS 引擎测顶点姿态和贴地。计时点截止到提交入口，不含驱动耗时、地形绘制或屏幕合成。
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const report=await page.evaluate(()=>{
    const level=(x,y)=>2.2+.052*x-.036*y+.093*Math.sin(.33*x)*Math.cos(.372*y);
    const cases=['deer/fawn','deer/buck','tiger','cow','yak','sheep','cat','dragon','hamster','albatross','seal','octopus'];
    const results=[];
    let counter=0;
    for(const key of cases){
      const [sp,coat]=key.split('/');
      const pet=PP.Pet.create(sp,coat||PP.SPECIES[sp].coats[0],sp,{shiny:false});
      const h=PP.HOME_PETS.height(pet);
      Object.assign(pet,{iw:{d:0},wild:true,anim:'walk',blinking:0});
      const m={m:[],feet:[],capturePet(t,p,n,pk){
        seen=t.I.length;
        counter+=p[0]+p[t.P.length-1]+n[0]+n[t.P.length-1]+pk;
        return true;
      }};
      let seen=0;
      const run=(first,count,mode)=>{
        const start=performance.now();
        pet.groundAt=mode==='flat'?null:level;
        for(let i=first;i<first+count;i++){
          const d=i*.006,u=22.12+d,v=18.643;
          pet.iw.d=d;pet.t=(i%41)/54;
          m.feet.length=0;
          PP.PET3DM.put(m,pet,u,v,level(u,v),.031*i,h);
        }
        return (performance.now()-start)/count;
      };
      const cold=run(0,1,'slope');
      run(1,45,'slope');
      if(!seen||!Number.isFinite(counter))throw Error('网格输出异常 '+key);
      const row={key,triangles:seen/3,cold};
      for(const mode of ['flat','slope']){
        const times=[];
        for(let j=0;j<11;j++)times.push(run(j*16,16,mode));
        times.sort((a,b)=>a-b);
        row[mode]={median:times[5],p90:times[9]};
      }
      results.push(row);
    }
    return results;
  });
  if(out)fs.writeFileSync(path.join(out,'pose-cost.json'),JSON.stringify(report,null,2));
  const means=k=>report.reduce((a,b)=>a+b[k].median,0)/report.length;
  return {species:new Set(report.map(a=>a.key.split('/')[0])).size,models:report.length,meanFlat:means('flat'),meanSlope:means('slope'),worstSlope:Math.max(...report.map(a=>a.slope.p90))};
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(e=>{console.error(e);process.exitCode=1;});
