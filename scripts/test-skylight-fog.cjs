// 直接检验桌面画布上的实际雾层，比较透过雾的近景和山脊。
// node scripts/test-skylight-fog.cjs [目录] [1200x800]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,size='1200x800']=process.argv.slice(2),[width,height]=size.split('x').map(Number);
assert(out&&width>=360&&height>=280&&process.env.DESKTOPIA_GPU==='1');
fs.mkdirSync(out,{recursive:true});
async function main(page){
  const spec=await page.evaluate(()=>{
    const P=window.PP,{G,scene:S}=P,settings=G.save.settings,source=P.env.at;
    if(!P.g3.init()||window.petAPI)throw Error('需要独立 WebGL 临时档');
    const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|software|warp|llvmpipe|basic render/i.test(driver))throw Error(driver);
    P.setView('band');
    Object.assign(settings,{sceneZ:innerWidth<480?2.2:1.35,weather:'fog',sceneInfo:false,bgH:2,size:2,sceneHidden:false,quiet:false});
    settings.seasonFix='winter';P.env.get();settings.seasonFix='summer';P.env.get();
    let phase='day';
    P.env.at=id=>{
      const e=source(id),hour={day:13,night:23,dawn:6,dusk:18}[phase];
      return {...e,holiday:null,time:{...e.time,phase,hour},date:new Date(2026,11,24,hour,7)};
    };
    const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
    const mean=a=>+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(4);
    window.fogFrame=(id,ph)=>{
      phase=ph;
      if(S.inside())S.leave();
      if(S.view()!==id){S.go(id);S.update(.37);}
      S.update(.52);S.hot(-50,-50);
      const {g}=S.layout(),actual=!!P.env.at(id).fx.fog;
      const w=Math.max(32,Math.round(g.W/8)),h=Math.max(12,Math.round(g.H/8));
      const cv=make(G.W,G.H),ctx=cv.getContext('2d',{willReadFrequently:true}),draw=ctx.drawImage;
      let overlay=null;
      ctx.drawImage=function(img,...args){
        if(img.width===w&&img.height===h&&args[2]===g.W&&args[3]===g.H&&this.globalCompositeOperation==='source-atop'){
          overlay=img.getContext('2d').getImageData(0,0,w,h).data;
        }
        return draw.call(this,img,...args);
      };
      function render(time){
        G.t=time;overlay=null;ctx.clearRect(0,0,G.W,G.H);S.render(ctx);S.renderFront(ctx);
        if(gl.getError()||gl.isContextLost()||actual!==!!overlay)throw Error('无法获取雾层 '+id+' '+ph+' '+actual);
        return overlay;
      }
      const a=render(9.35),stats={id,ph,fog:actual,leak:0};
      const raw=ctx.getImageData(0,0,G.W,G.H).data;
      for(let y=0;y<G.H;y++)for(let x=0;x<G.W;x++)if((x<g.x0||x>=g.x0+g.W||y<g.y0||y>=g.y0+g.H)&&raw[(y*G.W+x)*4+3]>7)stats.leak++;
      if(stats.leak)throw Error('超出桌面画布 '+id+' '+stats.leak);
      const frame=make(g.W,g.H);frame.getContext('2d').drawImage(cv,-g.x0,-g.y0);
      if(a){
        const b=render(28.7),back=[],front=[],luma=[];
        let changes=0;
        for(let i=0;i<a.length;i+=4){
          const y=(Math.floor(i/(4*w))+.5)/h;
          if(y>.74)front.push(a[i+3]/255);
          if(y>.29&&y<.48)back.push(a[i+3]/255);
          if(a[i+3]>38)luma.push(a[i]*.25+a[i+1]*.61+a[i+2]*.14);
          if(Math.abs(a[i+3]-b[i+3])>3)changes++;
        }
        Object.assign(stats,{front:mean(front),back:mean(back),peak:Math.max(...front),luma:mean(luma),changes});
        if(!changes||stats.front>.12||stats.back<.12||stats.back>.56||stats.back<stats.front*2||ph==='night'&&stats.luma>165)
          throw Error('雾层亮度或深度异常 '+JSON.stringify(stats));
      }
      return {stats,png:frame.toDataURL().split(',')[1]};
    };
    return {driver,ids:P.WORLD.map(([id])=>id),viewport:[innerWidth,innerHeight]};
  });
  const rows=[];
  for(const id of spec.ids)for(const ph of ['dawn','day','dusk','night']){
    const {stats,png}=await page.evaluate(args=>window.fogFrame(...args),[id,ph]);
    rows.push(stats);
    fs.writeFileSync(path.join(out,id+'-'+ph+'.png'),Buffer.from(png,'base64'));
  }
  fs.writeFileSync(path.join(out,'fog.json'),JSON.stringify({spec,rows},null,2));
  const fog=rows.filter(s=>s.fog),bound=(key,fn)=>fn(...fog.map(s=>s[key]));
  return {cases:rows.length,withFog:fog.length,maxFront:bound('front',Math.max),ridge:[bound('back',Math.min),bound('back',Math.max)]};
}
runPlaytest(main,{viewport:{width,height},nativeGPU:true,setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1;});
