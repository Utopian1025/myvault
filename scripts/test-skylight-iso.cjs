// 可选离线 CPU 画布专项。CANVAS_MODULE 指向本机已有的 @napi-rs/canvas。
// node scripts/test-skylight-iso.cjs ../Desktopia-evidence/B8skylight-iso-cpu
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas,Image}=require(process.env.CANVAS_MODULE||'@napi-rs/canvas');
const out=process.argv[2],source=path.resolve(__dirname,'../renderer');
assert(out,'需要单独的输出目录');
fs.mkdirSync(out,{recursive:true});
const settings={weather:'clear',seasonFix:'summer'};
const P={U:{clamp:(v,a,b)=>Math.max(a,Math.min(b,v))},G:{save:{settings}},holiday(){return null;}};
let tick=0;
const context=vm.createContext({window:{PP:P},console,performance:{now:()=>tick},setInterval(){}});
for(const name of ['env','horizons','weather3d']){
  const f=path.join(source,'js',name+'.js');
  vm.runInContext(fs.readFileSync(f,'utf8'),context,{filename:f});
}
const H=P.HORIZON,samples=[];
async function image(id){
  const f=path.join(source,'art/vistas',H.profile(id).name+'.js');
  const data=fs.readFileSync(f,'utf8').split('base64,')[1].split('"')[0];
  const im=new Image();
  im.src='data:image/png;base64,'+data;
  await im.decode();
  assert(im.naturalWidth>1900&&im.naturalHeight>700);
  return {im,loaded:true};
}
function options(info,id,hour,kind){
  settings.weather=kind;tick+=5000;
  const e=P.env.get(),fall=P.WEATHER3D.climate(id,e.fx);
  const fx={...e.fx,rain:fall.rain,snow:fall.flakes,storm:e.fx.storm&&fall.rain>0};
  const overcast=Math.min(1,fx.cloud*.5+(fall.rain?.35:0)+(fall.flakes?.25:0)+fx.dark);
  const phase=hour>18.7?'night':hour>17.1?'dusk':'day';
  const time={...e.time,hour,phase,rise:6,set:18},date=new Date(2026,11,24,0,Math.round(hour*60));
  const {solar,top,bot}=H.lighting({...e,time,date},fx,overcast,'summer',id);
  const tint=H.profile(id).air||[1,1,1];
  return {horizon:{info,id,phase,overcast,solar},time:3,skyTop:top.map((x,i)=>x*tint[i]),
    skyBot:bot.map((x,i)=>x*(1+(tint[i]-1)*.41)),...fall};
}
function compare(a,b,w,x0=0,x1=w,y0=0,y1=a.length/(w*4)){
  let n=0,peak=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=4*(w*y+x);
    const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    if(d>3)n++;
    if(d>peak)peak=d;
  }
  return {n,peak};
}
async function main(){
  for(const id of ['snow','antarctic','metro','sea','lake','cave']){
    const info=await image(id),b=H.profile(id);
    for(const [w,h] of [[515,525],[767,293],[283,541]]){
      const cv=createCanvas(w,h),ctx=cv.getContext('2d');
      const draw=(o,solar={})=>{
        const view={...o,horizon:{...o.horizon,solar:{...o.horizon.solar,...solar}}};
        ctx.clearRect(0,0,w,h);
        assert(H.paint(ctx,0,0,w,h,view,0));
        assert.equal(ctx.globalAlpha,1);
        assert.equal(ctx.globalCompositeOperation,'source-over');
        return ctx.getImageData(0,0,w,h).data;
      };
      let noon;
      for(const [tag,hour,kind] of [['day',13,'clear'],['dusk',17.54,'clear'],['night',22,'clear'],['blizzard',22,'heavysnow'],['storm',22,'storm']]){
        const o=options(info,id,hour,kind),a=draw(o),record={id,w,h,tag};
        if(w===515||b.polar&&tag==='night')fs.writeFileSync(path.join(out,id+'-'+tag+'-'+w+'.png'),cv.toBuffer('image/png'));
        if(tag==='day')noon=a;
        for(let i=3;i<a.length;i+=4)assert.equal(a[i],255);
        if(hour===22){
          const above=draw(o,{moon:[0,0,1]}),below=draw(o,{moon:[0,0,-1]});
          record.moon=compare(above,below,w);
          if(b.rock||kind!=='clear')assert.equal(record.moon.peak,0);
          else assert(record.moon.n>10,id+' 明月未绘制');
          if(b.polar){
            try{b.polar=false;record.aurora=compare(a,draw(o),w);}
            finally{b.polar=true;}
            if(kind==='clear')assert(record.aurora.n>w,id+' 光幕未绘制');
            else assert.equal(record.aurora.peak,0);
          }
          if(id==='snow'&&tag==='night'&&w===515){
            // 冰川原画主峰 (549,119)，本镜头下是第 84 列附近，高约 86 像素。
            let unlit;
            try{b.polar=false;unlit=draw(o);}
            finally{b.polar=true;}
            record.behind=compare(a,unlit,w,82,87,104,192);
            record.above=compare(a,unlit,w,82,87,0,78);
            assert.equal(record.behind.peak,0);
            assert(record.above.n>15);
          }
          if(tag==='night'&&id==='metro'){
            record.shore=compare(a,draw(o,{night:0}),w,0,w,Math.floor(.48*h),Math.ceil(.61*h));
            assert(record.shore.n>20);
          }
          if(b.rock)assert.equal(compare(noon,a,w).peak,0);
        }
        samples.push(record);
      }
    }
  }
  assert.equal(samples.length,90);
  fs.writeFileSync(path.join(out,'iso.json'),JSON.stringify(samples,null,2));
  console.log(JSON.stringify({passed:true,frames:samples.length,peak:samples.find(r=>r.behind),port:samples.filter(r=>r.shore)},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
