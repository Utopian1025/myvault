// 在隔离档复用托盘模型和命令。浏览器不能验证操作系统原生托盘。
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/pixels/menu');
async function play(page){
  fs.mkdirSync(out,{recursive:true});
  const route=await page.evaluate(()=>{
    if(window.petAPI)throw Error('必须使用临时浏览器档');
    const P=PP,s=P.G.save.settings;
    P.menuRun('mode:mini');
    const first=P.menuModel(null,true)[0],cmd=first.sub?.find(q=>q.id==='mode:band');
    if(!cmd||cmd.checked)throw Error('未在托盘视图子菜单找到风景');
    P.menuRun(cmd.id);
    if(P.curView()!=='band'||P.G.isle||!P.menuModel(null,true)[0].sub.find(q=>q.id===cmd.id)?.checked)throw Error('切换风景失败');
    Object.assign(s,{sceneHidden:false,sceneZ:1.35,bgH:2,size:2,sceneInfo:false,quiet:true,seasonFix:'summer',weather:'partly'});
    P.env.get();
    const at=P.env.at;
    P.env.at=id=>{const env=at(id);return {...env,holiday:null,time:{...env.time,phase:'dusk',hour:18,light:.35}};};
    return {from:first.label,command:cmd.id,label:cmd.label,to:P.curView(),places:P.WORLD};
  });
  const rows=[];
  for(const [scene,label] of route.places){
    const shot=await page.evaluate(id=>{
      const P=PP,S=P.scene,G=P.G;
      if(S.view()!==id){S.go(id);S.update(.52);}
      S.update(.61);P.debug.update(1/30);S.hot(-50,-50);G.t=7.83;P.debug.render();
      const {g,L}=S.layout(),V=L.v;
      if(S.view()!==id||S.inside()||!V||!V.backdrop||!G.save.settings.quiet)throw Error('进入失败 '+id);
      const cv=document.createElement('canvas');cv.width=g.W;cv.height=g.H;
      const c=cv.getContext('2d');
      c.drawImage(document.getElementById('stage'),g.x0,g.y0,g.W,g.H,0,0,g.W,g.H);
      const cached=V.backdrop,initial=P.env.at(id);
      S.update(1/30);G.t+=1/30;P.debug.render();
      if(cached!==V.backdrop)throw Error('同一时段重绘远景 '+id);
      return {image:cv.toDataURL(),skyTracks:cached.tracks.length,weather:initial.weather.kind,phase:initial.time.phase};
    },scene);
    const {image,...stats}=shot,name=scene+'-menu-dusk';
    fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(image.split(',')[1],'base64'));
    rows.push({name,scene,label,...stats});
  }
  if(rows.length!==15)throw Error('风景数量变化');
  const report={route,rows};
  fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify(report,null,2));
  return report;
}
runPlaytest(play,{viewport:{width:1200,height:800},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1;});
