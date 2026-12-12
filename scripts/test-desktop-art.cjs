// 桌面风景实拍。沿用 playtest-browser.cjs 的临时存档，不读取玩家数据。
// node scripts/test-desktop-art.cjs ../Desktopia-evidence/B8desk-1 [--baseline] [--homes] [--weather] [--narrow] [--ids=forest,sea]
const fs = require('node:fs');
const path = require('node:path');
const { runPlaytest } = require('./playtest-browser.cjs');
const args = process.argv.slice(2);
const out = path.resolve(args.find(x=>!x.startsWith('--'))||'../Desktopia-evidence/B8desk-review');
const baseline = args.includes('--baseline');
const ids = args.find(x=>x.startsWith('--ids='))?.slice(6).split(',');
const seasons = args.includes('--seasons') ? ['summer', 'winter', 'spring', 'autumn'] : ['summer'];
const viewport = {width:1200,height:800};
const small = {width:376,height:460};
const shot = (name,url)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64'));

async function play(page) {
  fs.mkdirSync(out,{recursive:true});
  const renderer = await page.evaluate(() => {
    const check = (ok,msg) => { if(!ok) throw Error(msg); };
    check(!window.petAPI,'必须使用浏览器临时存档');
    check(PP.g3.ok(),'WebGL2 未就绪');
    const gl = PP.g3.canvas().getContext('webgl2'), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const Q = window.dqa = { sheets:{},occluded:[], builds:0, uploaded:0, released:0, lastTriangles:0 };
    const { G, scene:S } = PP, settings = G.save.settings, src = PP.env.at, upload = PP.g3.upload, release = PP.g3.release;
    PP.g3.upload = function(m,...rest){ Q.uploaded++; Q.lastTriangles=m.p.length/9; return upload.call(this,m,...rest); };
    PP.g3.release = function(m){ Q.released++; return release.call(this,m); };
    const build = PP.VSCENE.build;
    PP.VSCENE.build = function(...a){ Q.builds++; return build.apply(this,a); };
    Q.phase = 'day';
    PP.env.at = function(id) {
      const env = src(id), time = {...env.time,phase:Q.phase,hour:({day:13,night:23,dawn:6,dusk:18})[Q.phase],light:({day:1,night:.04,dawn:.46,dusk:.35})[Q.phase]};
      return {...env,holiday:null,time,date:new Date(2026,5,24,time.hour,12)};
    };
    PP.setView('band');
    Object.assign(settings, {sceneZ:1.35,sceneInfo:false,bgH:2,size:2,sceneHidden:false,quiet:false});
    const stage = document.getElementById('stage');
    Q.make = (w,h)=>{const c = document.createElement('canvas'); c.width=w;c.height=h;return c;};
    Q.percentile = (arr,q) => +arr.slice().sort((a,b)=>a-b)[Math.floor((arr.length-1)*q)].toFixed(2);
    Q.capture = function({id,sp,season,phase,weather,zoom,name,sheet,baseline,real}) {
      Q.phase=phase;
      Object.assign(settings,{sceneZ:zoom, weather,seasonFix:season==='winter'?'summer':'winter'});
      PP.env.get();
      settings.seasonFix=season;
      PP.env.get();
      const start = performance.now();
      const frame = () => { PP.debug.render(); };
      if(!sp && S.inside()) S.leave();
      if(S.view()!==id) { S.go(id); S.update(.37); }
      if(sp && S.inside()!==sp) S.enter(sp);
      S.update(.55);
      check(S.view()===id && (!sp || S.inside()===sp),'场景切换失败 '+name);
      const lb = performance.now(), {g,L}=S.layout(), V = L.v;
      check(V && V.cw>0 && V.ch>0,'布局缺失 '+name);
      const layoutMs = +(performance.now()-lb).toFixed(2);
      const glError = gl.getError();
      check(!glError,'WebGL 错误 '+name+' '+glError);
      G.t = 7.3;
      for(let i=0;i<(weather==='clear'?3:42);i++) { G.t+=1/30; S.update(1/30); }
      PP.debug.update(1/30);
      S.hot(-50,-50);
      G.t=9.35;
      frame();
      const initialMs = +(performance.now()-start).toFixed(2);
      const left = Math.max(0,g.x0-10), top=Math.max(0,g.y0-28), w=G.W-left, h=G.H-top;
      const cv=Q.make(w,h), ctx=cv.getContext('2d');
      ctx.drawImage(stage,left,top,w,h,0,0,w,h);
      const live = real ? cv.toDataURL() : null;
      // 另存同机位背景层，去掉动物遮挡。门牌、灯火和天气仍走游戏实际渲染。
      const bg = Q.make(G.W,G.H), c=bg.getContext('2d',{willReadFrequently:true});
      const renderBg=()=>{c.clearRect(0,0,G.W,G.H);S.render(c);S.renderFront(c);};
      renderBg();
      const image=c.getImageData(0,0,G.W,G.H).data;
      let leak=0,pixels=0,bounds=[G.W,G.H,0,0];
      for(let y=0;y<G.H;y++)for(let x=0;x<G.W;x++){
        if(image[(y*G.W+x)*4+3]<8)continue;
        if(x<g.x0 || x>=g.x0+g.W || y<g.y0 || y>=g.y0+g.H)leak++;
        bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y);
        pixels++;
      }
      if(!baseline)check(leak===0,'背景越过桌面风景边界 '+name+' '+leak);
      check(pixels>g.W*g.H*.13,'实拍面积过小 '+name+' '+pixels);
      ctx.clearRect(0,0,w,h); ctx.drawImage(bg,left,top,w,h,0,0,w,h);
      (Q.sheets[sheet] ||= []).push({cv,name});
      const stats = {name,layoutMs,initialMs,scene:id,season:PP.env.at(id).season,weather:PP.env.at(id).weather.kind,
        size:[g.W,g.H],bounds,pixels,leak,triangles:Q.lastTriangles,waterGlints:V.wpx.length,homes:L.homes.map(h=>h.species),pets:G.pets.map(p=>p.d.species)};
      stats.parts = (V.parts||[]).map(p=>[p.home||p.action||p.tip,p.n]);
      stats.stations=V.banks?.length;
      if(!baseline){
        for(let j=0;j<(V.parts||[]).length;j++){
          const part=V.parts[j];
          if(!part.n){Q.occluded.push(name+' 被完全遮住 '+(part.home||part.tip));continue;}
          if(!part.action)continue;
          let visible=false;
          for(let i=0;i<V.pick.length&&!visible;i++)if(V.pick[i]===j+1){
            const x=V.cx0+(i%V.cw+.5)*V.p,y=g.y0+(Math.floor(i/V.cw)+.5)*V.p;
            visible=S.hot(x,y)===part;
          }
          if(!visible)Q.occluded.push(name+' 不能点到 '+part.tip);
        }
        if(V.fishPixels?.length&&id!=='sea')check(stats.stations>0,name+' 岸边没有无遮挡的站位');
      }
      const bySpecies = {};
      for(const h of L.homes){
        let found = null;
        for(let y=Math.ceil(h.y0*g.u);y<=h.y1*g.u&&!found;y+=2)for(let x=Math.ceil(h.x0*g.u);x<=h.x1*g.u;x+=2) {
          if(S.hot(x,y+g.y0)?.home===h.species){found=[x,y+g.y0];break;}
        }
        if(!found)bySpecies[h.species]=false;
      }
      stats.hiddenHomes = Object.keys(bySpecies);
      if(!baseline)check(stats.hiddenHomes.length===0,'家门点不到 '+name+' '+stats.hiddenHomes);
      if(sp){
        const door=L.hots.find(h=>h.leave);
        check(door && S.hot(g.u*(door.x0+door.x1)*.5,g.y0+g.u*(door.y0+door.y1)*.5)?.leave,'找不到出门点 '+sp);
      }
      if(!baseline && !sp){
        const kinds = {forest:'river',mountain:'river',jungle:'river',lake:'lake',savanna:'lake',desert:'lake',cave:'cave',undergrove:'cave',beach:'sea',sea:'sea',snow:'polar',antarctic:'polar'};
        const hits=V.fishPixels || [], kind=kinds[id];
        check(typeof S.waterAt==='function' && (!!hits.length===!!kind),'水域不符合预期 '+name+' '+hits.length);
        stats.waterPixels=hits.length;
        let valid=0, hover=0;
        const seenBanks=new Set();
        for(let j=0;j<hits.length;j+=Math.max(1,Math.floor(hits.length/160))){
          const i=hits[j],x=V.cx0+(i%V.cw+.5)*V.p,y=g.y0+(Math.floor(i/V.cw)+.5)*V.p, hit=S.waterAt(x,y);
          if(hit && hit.kind===kind && hit.scene===id && [hit.x,hit.y,hit.u,hit.v,hit.z,hit.shoreX,hit.shoreY].every(Number.isFinite)){
            valid++;
            seenBanks.add(hit.shoreX+','+hit.shoreY);
            if(id!=='sea'){
              const zone=S.vzone(),front=S.vground();
              check(hit.shoreX>=zone[0]&&hit.shoreX<=zone[1]&&hit.shoreY>=front-S.vdepth()&&hit.shoreY<=front,name+' 站位越出步行区');
            }
            if(S.hot(x,y)?.water){ hover++; stats.waterSample=hit; }
          }
        }
        stats.activeStations=seenBanks.size;
        check(!hits.length || valid && hover,'有效水面无法点选 '+name);
        check(!S.waterAt(g.x0-1,g.y0) && !S.waterAt(g.x0+g.W+2,g.y0+g.H),'水面越界 '+name);
        settings.sceneHidden=true;
        check(!S.waterAt(stats.waterSample?.x,stats.waterSample?.y),'隐藏时仍能点水面 '+name);
        settings.sceneHidden=false;
      }
      S.hot(-20,-20);
      if(real) {
        const warmBuilds = Q.builds;
        const timings=[];
        for(let i=0;i<29;i++){
          const a=performance.now();
          G.t += 1/30;
          frame();
          if(i>=5)timings.push(performance.now()-a);
        }
        stats.warmP50=Q.percentile(timings,.5); stats.warmP95=Q.percentile(timings,.95);
        check(Q.builds===warmBuilds,'静态层在连续帧内被重复构建 '+name);
      }
      if(sp)S.click(L.hots.find(h=>h.leave));
      return {live,bg:cv.toDataURL(),stats};
    };
    Q.montage = (key,start)=>{
      const shots = Q.sheets[key].slice(start,start+15), cols=Math.min(3,shots.length), w=410,h=392;
      const out=Q.make(cols*w,Math.ceil(shots.length/cols)*h),ctx=out.getContext('2d');
      ctx.fillStyle='#242735'; ctx.fillRect(0,0,out.width,out.height);
      shots.forEach(({cv,name},i)=>{
        const x=(i%cols)*w,y=Math.floor(i/cols)*h;
        ctx.fillStyle='#c9d1db'; ctx.font='14px sans-serif';
        ctx.fillText(name,x+14,y+22);
        const fit=Math.min((w-20)/cv.width,(h-33)/cv.height);
        ctx.drawImage(cv,x+(w-cv.width*fit)/2,y+27,cv.width*fit,cv.height*fit);
      });
      return out.toDataURL();
    };
    return { dev:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'WebGL2',scenes:PP.WORLD.map(([id])=>id) };
  });
  const rows=[], homes=[], scenes=ids||renderer.scenes;
  async function snap(id, opt) {
    const req = {id,season:'summer',phase:'day',weather:'clear',zoom:1.35,name:id,sheet:'day',real:false,baseline,...opt};
    const {bg,live,stats}=await page.evaluate(r=>window.dqa.capture(r),req);
    shot(req.name,bg);if(live)shot(req.name+'-live',live);
    rows.push(stats);
    if(req.real)for(const sp of stats.homes)homes.push({id,sp});
    console.error('实拍',req.name,stats.layoutMs,stats.leak,stats.waterPixels??'-');
  }
  for(const id of scenes){
    await snap(id,{real:true});
    await snap(id,{name:id+'-night',sheet:'night',phase:'night'});
  }
  for(const season of seasons.slice(1))for(const id of scenes){
    await snap(id,{name:id+'-'+season,sheet:season,season});
  }
  if(args.includes('--weather'))for(const [id,weather,phase,season] of [
    ['forest','fog','dawn','autumn'],['lake','rain','dusk','summer'],['forest','partly','day','spring'],
    ['meadow','windy','dusk','autumn'],['jungle','storm','day','summer'],['snow','heavysnow','night','winter'],
    ['cave','storm','day','autumn'],['antarctic','heavysnow','dawn','winter'],['undergrove','snow','day','winter'],
    ['savanna','partly','dusk','autumn'],['academy','clear','dusk','winter'],['beach','rain','day','summer'],
    ['sea','clear','dusk','spring'],['farm','snow','dawn','winter'],['mountain','fog','day','spring']
  ])await snap(id,{weather,phase,season,name:[id,weather,phase].join('-'),sheet:'weather'});
  if(args.includes('--homes'))for(const {id,sp} of homes)await snap(id,{sp,name:'home-'+sp,sheet:'homes'});
  if(args.includes('--narrow')){
    await page.setViewportSize(small);
    for(const id of scenes)await snap(id,{zoom:2.2,name:id+'-small',sheet:'small'});
  }
  const summary=await page.evaluate(()=>{const Q=window.dqa;return {occluded:Q.occluded,builds:Q.builds,uploaded:Q.uploaded,released:Q.released,sheets:Object.entries(Q.sheets).map(([k,v])=>[k,v.length])};});
  if(!baseline && summary.uploaded!==summary.released)throw Error('桌面场景上传和释放不对等 '+JSON.stringify(summary));
  for(const [k,n] of summary.sheets)for(let i=0;i<n;i+=15)shot('_'+k+(i?'-'+(i/15+1):''),await page.evaluate(([k,i])=>window.dqa.montage(k,i),[k,i]));
  const report={renderer,summary,rows};
  fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify(report,null,2));
  if(summary.occluded.length)throw Error('有物件被遮住 '+JSON.stringify(summary.occluded));
  return report;
}
if (require.main===module)runPlaytest(play,{
  viewport,
  nativeGPU:process.env.DESKTOPIA_GPU==='1',
  setup: page => page.addInitScript(()=>{
    let seed=37;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    window.requestAnimationFrame=()=>0;
  })
}).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={play};
