// node scripts/test-deck-orbit.cjs [证据目录] [--live]
// 对照桌面方窗连续拖动途中实际的悬臂距离。--live 仅补拍少数异常点附近的正式场景。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]),live=process.argv.includes('--live');
const before=process.argv.find(s=>s.startsWith('--reference='))?.slice(12);
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const q=await page.evaluate(async live=>{
    const P=PP,I=P.isle,D=I.fpDebug,S=P.G.save.settings;
    P.noWarm=true;P.G.save.flags.journalWelcome=1;
    if(!P.g3.init())throw Error('需要 WebGL 2');
    Object.assign(S,{fpBox:{cx:.47,cy:.56,size:563},fpDist:7,fpMouse:false,fpFull:false,worldHigh:false,reduceMotion:true,fpKeysHide:true,fpQ:'fine'});
    if(!P.JOURNEY.enter(false,false))throw Error('无法进入甲板屋');
    if(live){await P.g3.fullWorld();await P.HORIZON.prepare(null).ready;}
    const f=I.fpState(),p=f.p;
    Object.assign(f,{q:{u:25,v:49.5,z:.25,lv:1},yaw:-1.6099919287219515,pitch:-.12,camD:7,air:false,swim:false,auto:null,bankAim:null});
    f.keys.clear();
    const rows=[],samples=[],images=[];
    const draw=(yaw,pitch,save)=>{
      I.orbit({yaw,pitch});
      f._cam=null;f._camT=null;f.last=performance.now();
      const camera=D.cam();
      const row={yaw,pitch,actual:camera.pitch,back:camera.third,eye:camera.eye,body:f._hero?.eyeWorld};
      if(save){
        samples.push(row);if(!live)return row;
        const c=document.createElement('canvas');c.width=innerWidth;c.height=innerHeight;
        const ctx=c.getContext('2d');I.renderBack(ctx);I.renderFront(ctx);
        const b=P.WORLD_WINDOW.bounds(),frame=document.createElement('canvas');frame.width=b.w;frame.height=b.h;
        frame.getContext('2d').drawImage(c,-b.x,-b.y);
        images.push([save,frame.toDataURL('image/jpeg',.95).split(',')[1]]);
      }
      return row;
    };
    const pitch=-.3783405471639838;
    for(let n=0;n<720;n++)rows.push(draw(Math.PI*n/360,pitch));
    for(let i=0;i<=3;i++)draw(2.6677371316370024-(2.6677371316370024-1.094150758080481)*i/3,pitch,'move-'+i);
    const bad=rows.filter(x=>x.back<.1);
    for(const [i,j] of [0,.5,.99].entries())if(bad.length)draw(bad[Math.floor(j*bad.length)].yaw,pitch,'short-'+i);
    return {rows,samples,images,uid:p.d.species,at:f.q,count:bad.length};
  },live);
  for(const [key,image] of q.images)fs.writeFileSync(path.join(out,key+'.jpg'),Buffer.from(image,'base64'));
  delete q.images;
  fs.writeFileSync(path.join(out,'deck.json'),JSON.stringify(q,null,2));
  console.log('相机',q.uid,q.count,q.samples.map(x=>[+x.yaw.toFixed(4),+x.back.toFixed(2)]));
  assert.equal(q.uid,'cat');assert.equal(q.count,0,'持续自由环看不应进入双眼');
  return {views:q.rows.length,short:q.count};
},{nativeGPU:live,viewport:{width:1440,height:852},async setup(page){
  page.setDefaultTimeout(120000);await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  if(before)await page.route('**/js/island.js',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(before,'utf8')}));
}}).catch(e=>{console.error(e);process.exitCode=1;});
