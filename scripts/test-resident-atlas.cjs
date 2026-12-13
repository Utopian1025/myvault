// 各岛观察点。实点地图，逐步走到动物旁，按实景 WebGL 编号验收，不把目标编号当成瞄准结果。
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],names=process.argv[3]?.split(',');
const width=Number(process.argv[4])||1112,height=Number(process.argv[5])||720;
if(out)fs.mkdirSync(out,{recursive:true});
const opts={viewport:{width,height},nativeGPU:process.env.DESKTOPIA_GPU==='1',async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}};
runPlaytest(async page=>{
  const list=await page.evaluate(()=>{
    const env=PP.env.get();
    PP.season=()=>'summer';PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    Object.assign(PP.G.save.settings,{fpHands:true,fpMouse:false,fpFull:true,fpKeysHide:true,fpDist:0,fpQ:'fine'});
    PP.setView('isle');PP.isle.sync();PP.isle.fpStart();return PP.DEST.LIST;
  });
  const report=[];
  const save=(id,src)=>{if(out&&src)fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(src,'base64'));};
  for(const id of names||list){
    const {pks,map}=await page.evaluate(async({id,shots,width,height})=>{
      const I=PP.isle,D=I.fpDebug;
      await PP.HORIZON.prepare(id).ready;
      I.travel(id);D.rebuild();D.nav();
      const c=document.createElement('canvas');c.width=width;c.height=height;
      const g=c.getContext('2d');
      const draw=()=>{I.fpState().last=performance.now();I.renderBack(g);I.renderFront(g);};
      draw();D.mapToggle();D.mapRender(g,width,height);
      const pks=PP.DEST.wildPositions(id).map(a=>a.pk);
      if(width>=1100&&height<=730 && D.mapState().links.filter(l=>l.p.animal).length!==pks.length)throw Error(id+' 岛上动物索引不全');
      const map=shots&&c.toDataURL().split(',')[1];
      D.mapToggle();return {pks,map};
    },{id,shots:!!out,width,height});
    save(id+'-atlas',map);
    for(const pk of pks){
      const row=await page.evaluate(async({id,pk,shots,width,height})=>{
        const I=PP.isle,D=I.fpDebug,f=I.fpState(),g=PP.g3;
        f.keys.clear();f.mx=f.my=null;f.freeMouse=false;
        const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');
        D.mapToggle();D.mapRender(ctx,width,height);
        const state=D.mapState(),link=state.links.find(l=>l.p.animal===pk);
        const a=PP.DEST.wildPositions(id).find(a=>a.pk===pk);
        if(link)D.mapClick(link.x+108,link.y+26);else D.mapClick(state.r.X(a.u),state.r.Y(a.v));
        if(f.mapGoal?.animal!==pk ||D.mapState())throw Error(id+' '+pk+' 点击没有选中');
        let steps=0,blocked=0;
        for(;steps<1100&&(f.mapGoal||f.auto);steps++){
          D.tick(1/30);if(D.blocked(f.q.u,f.q.v,f.q.z))blocked++;
        }
        for(let j=0;j<12;j++)D.tick(1/30);
        f.aim=null;f.aimT=-Infinity;f.waitPick=null;g.cancelHover();
        for(let j=0;j<4&&!f.aim;j++){
          ctx.clearRect(0,0,width,height);f.last=performance.now();
          I.renderBack(ctx);I.renderFront(ctx);
          const gl=g.canvas().getContext('webgl2');
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
          if(gl.isContextLost()||gl.getError())throw Error('WebGL '+id);
          await new Promise(r=>setTimeout(r,0));
        }
        const hot=D.hot(), good=hot?.pk===pk&&hot?.k==='resident'&&!D.fpRange(hot);
        const png=shots&&c.toDataURL().split(',')[1];
        if(good)I.click(hot);
        const pos=n=>Math.round(n*100)/100;
        return {id,pk,species:a.species,steps,blocked,where:[pos(f.q.u),pos(f.q.v),pos(f.q.z)],
          distance:pos(Math.hypot(f.q.u-a.u,f.q.v-a.v)),aim:f.aim||'',hot:hot?.pk,error:f._herr,
          ok:!!good&&!blocked&&!f._herr&&!f.swim&&!f.mapGoal&&!f.auto&&I.dest()===id,png};
      },{id,pk,shots:!!out,width,height});
      save(id+'-'+pk,row.png);delete row.png;report.push(row);
      if(!row.ok)console.error('Failed',JSON.stringify(row));
    }
    console.error(id,pks.length);
  }
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  const errors=report.filter(r=>!r.ok);
  if(errors.length)throw Error('未通过 '+errors.length+'/'+report.length);
  return {worlds:report.length,steps:report.reduce((s,r)=>s+r.steps,0),blocked:report.reduce((s,r)=>s+r.blocked,0)};
},opts).catch(e=>{console.error(e);process.exitCode=1;});
