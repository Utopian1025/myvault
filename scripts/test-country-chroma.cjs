// 同一视点、视窗与季节比较田园总色阶。颜色口径见 docs/B9美术和体验.md。
// node scripts/test-country-chroma.cjs 旧图目录 新图目录 输出.json [farm,garden,...]
'use strict';
const {loadImage,createCanvas}=require('@napi-rs/canvas');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const [a,b,out,worlds='farm,garden,orchard,pasture,coffee']=process.argv.slice(2);
const read=dir=>JSON.parse(fs.readFileSync(path.join(dir,'walk.json'),'utf8'));
const tour=[read(a),read(b)];
for(const key of ['sky','season','width','height'])assert.equal(tour[0].info[key],tour[1].info[key],key);
const {width,height,sky,season}=tour[0].info,canvas=createCanvas(width,height),ctx=canvas.getContext('2d');
const fresh=()=>({pixels:0,high:0,Y224:0,Y240:0,Yavg:0});
const report={width,height,sky,season,excludeBottom:44,frames:[],worlds:{},skipped:[]};
const totals=[fresh(),fresh()];
const sum=(a,b)=>Object.keys(a).forEach(k=>a[k]+=b[k]);
const area=s=>Object.fromEntries(Object.entries(s).map(([k,v])=>[k,k==='pixels'?v:+(v/s.pixels*(k==='Yavg'?1:100)).toFixed(4)]));
async function colors(file){
  const im=await loadImage(file);
  assert.equal(im.width,width);assert.equal(im.height,height);
  ctx.clearRect(0,0,width,height);ctx.drawImage(im,0,0);
  // 剔除独立窗口底边；JPEG 不保留该区域原来的全透明 alpha。
  const p=ctx.getImageData(0,0,width,height-44).data;
  const s=fresh();
  for(let i=0;i<p.length;i+=4){
    if(p[i+3]<128)continue;
    const r=p[i],g=p[i+1],b=p[i+2],y=.2126*r+.7152*g+.0722*b,peak=Math.max(r,g,b);
    s.pixels++;s.Yavg+=y;
    if(peak>=150&&peak-Math.min(r,g,b)>=90)s.high++;
    if(y>=224)s.Y224++;if(y>=240)s.Y240++;
  }
  return s;
}
(async()=>{
  for(const id of worlds.split(',')){
    const trips=tour.map(t=>t.trips.find(row=>row.id===id));
    const summary=[fresh(),fresh()];
    for(const origin of trips[0].stops){
      const f=trips[1].stops.find(k=>k.name===origin.name);
      const name=id+'-'+origin.name;
      const aim=f?Math.abs(origin.yaw-f.yaw)+Math.abs(origin.pitch-f.pitch):Infinity;
      const dist=f?Math.hypot(origin.at.u-f.at.u,origin.at.v-f.at.v,origin.at.z-f.at.z):Infinity;
      if(aim>.025||dist>.089){
        report.skipped.push({name,dist,aim});continue;
      }
      const pair=[];
      for(const dir of [a,b]){
        const counts=await colors(path.join(dir,name+'.jpg'));
        sum(summary[pair.length],counts);sum(totals[pair.length],counts);
        pair.push(area(counts));
      }
      report.frames.push({name,dist,aim,pair});
    }
    assert.ok(summary[0].pixels>=width*(height-44)*5,id+' 缺少同机位对照');
    report.worlds[id]=summary.map(area);
  }
  report.total=totals.map(area);
  fs.writeFileSync(out,JSON.stringify(report,null,2));
  console.log(JSON.stringify({count:report.frames.length,skipped:report.skipped.map(s=>s.name),total:report.total}));
})().catch(e=>{console.error(e);process.exitCode=1});
