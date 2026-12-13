// node scripts/test-pixel-route.cjs [screenshots]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const root=process.argv[2];
async function run(page){
  if(root)fs.mkdirSync(root,{recursive:true});
  const shot=async name=>{if(root)await page.screenshot({path:path.join(root,name+'.png')});};
  await page.evaluate(()=>{
    const S=PP.scene,G=PP.G;
    Object.assign(G.save.settings,{mode:'band',size:2,scene:'forest',isle:false,taskbar:false,reduceMotion:false});
    const canvas=document.querySelector('#stage'),g=canvas.getContext('2d');
    const update=(dt=.0333)=>{PP.debug.update(dt);PP.debug.render();};
    const rows=()=>{
      const list=[...document.querySelectorAll('#ui>.toast')];
      const out=list.map(t=>{
        const r=t.getBoundingClientRect(),s=getComputedStyle(t);
        if(s.pointerEvents!=='none'||r.left<0||r.right>innerWidth+.01||r.bottom>innerHeight||r.top<0||t.scrollWidth>t.clientWidth+1)throw Error('字幕遮挡 '+JSON.stringify({s:t.textContent,r,w:t.scrollWidth,c:t.clientWidth}));
        return {text:t.textContent,top:r.y,bottom:r.bottom};
      }).sort((a,b)=>a.top-b.top);
      if(out.some((v,i)=>i&&v.top<out[i-1].bottom-1))throw Error('字幕叠在一起 '+JSON.stringify(out));
      return out;
    };
    const sample=()=>{
      const {x0,y0,W,H}=S.geo(),data=g.getImageData(x0,y0,W,H).data;
      let n=0,m=0,black=0,hash=0;
      for(let i=0;i<data.length;i+=16){
        if(data[i+3]<245)continue;
        const l=.3*data[i]+.57*data[i+1]+.13*data[i+2];
        if(l<18)black++;
        m+=l;n++;hash=(Math.imul(hash,31)+Math.floor(l))>>>0;
      }
      const br=g.getImageData(x0+W-3,y0+1,2,2).data;
      return {id:S.view(),light:Math.round(m/n),black:+(black/n).toFixed(4),count:n,hash,corner:br[3]};
    };
    window.desk={S,rows,update,sample};
    PP.setMode('band',true);
    for(let t=0;t<27;t++)update();
  });
  const rows=[];
  for(const [i,id] of ['beach','snow','forest'].entries()){
    const seq=[];
    for(let t=0;t<=14;t++){
      seq.push(await page.evaluate(({id,t})=>{
        if(t===0)desk.S.go(id);
        desk.update(1/30);return desk.sample();
      },{id,t}));
      if(!i&&[0,4,6,8,14].includes(t))await shot('travel-'+t);
    }
    const low=Math.min(...seq.map(r=>r.light)),high=Math.max(...seq.map(r=>r.black));
    assert(seq.every(r=>r.id===id&&r.count>1400&&r.light>21&&r.black<.26&&!r.corner),JSON.stringify(seq));
    rows.push({id,low,high,frames:seq.length});
  }
  const home=await page.evaluate(()=>{
    const {S,sample,update}=desk,counts=[];
    for(const enter of [true,false]){
      if(enter)S.enter('cat');else S.leave();
      for(let n=0;n<14;n++){update(1/30);counts.push(sample());}
    }
    const before=S.view();S.go('beach');S.go('farm');S.go(before);update(.04);
    if(S.view()!==before)throw Error('返回原景未取消');
    return {n:counts.length,low:Math.min(...counts.map(v=>v.light)),inside:S.inside};
  });
  assert(home.low>23&&!home.inside);
  await page.evaluate(()=>{
    for(const id of ['farm','snow','sea','forest','beach','farm']){desk.S.go(id);desk.update(.04);}
    for(let i=0;i<14;i++)desk.update();
  });
  await page.waitForTimeout(260);
  const here=await page.evaluate(()=>desk.rows());
  assert.equal(here.length,1);assert(here[0].text.includes('农场'));
  await shot('last-place');
  await page.evaluate(()=>{
    PP.ui.toast('小羊送来一团刚剪的羊毛','gift');
    PP.ui.toast('小羊送来一团刚剪的羊毛','gift');
    PP.ui.toast('一枚蛋轻轻动了一下','egg');
    PP.ui.toast('试着把刚从山里带回来的小灯，放在喜欢的房间里。可以再把它收回来，换一个位置或换一种色调。',4);
  });
  await page.waitForTimeout(245);await shot('layers');
  const stacks=[await page.evaluate(()=>desk.rows())];
  assert.equal(stacks[0].length,4);
  for(const [width,height] of [[400,415],[335,304],[828,660]]){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(285);
    stacks.push(await page.evaluate(()=>desk.rows()));await shot('window-'+width);
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  const reduced=await page.evaluate(()=>{
    const {S,sample,update}=desk;
    S.go('snow');update(1/60);
    const a=sample();for(let i=0;i<30;i++)update(1/60);
    return [a,sample()];
  });
  assert(Math.abs(reduced[0].light-reduced[1].light)<10);
  await page.waitForFunction(()=>!document.querySelector('.toast'),null,{polling:90,timeout:5700});
  return {rows,home,here,stacks,reduced};
}
if(require.main===module)runPlaytest(run,{viewport:{width:936,height:668},
  setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})
}).catch(e=>{console.error(e);process.exitCode=1;});
