// node scripts/test-angling.cjs ../Desktopia-evidence/waters [home,metro,...]
// 只移动测试相机到真实岸格并快进等待时间。实际水域求交、遮挡、鼠标选饵、抛竿和鱼获结算使用游戏代码。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/angling');
const ids=process.argv[3]?.split(',')||null;
fs.mkdirSync(out,{recursive:true});
const options={viewport:{width:880,height:584},nativeGPU:process.env.DESKTOPIA_GPU==='1',
 async setup(page){
   page.setDefaultTimeout(120000);
   await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=183095;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
   await page.exposeFunction('photo',(name,jpg)=>fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(jpg,'base64')));
 }
};
async function play(page){
  const rows=[],errors=[];
  const groups=await page.evaluate(async requested=>{
    const P=PP,I=P.isle,D=I.fpDebug;
    if(!P.g3.init())throw Error('WebGL 2');
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    const env=P.env.get();P.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    P.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),c=document.querySelector('#stage'), A=PP.ANGLING;
    c.width=P.G.W;c.height=P.G.H;const ctx=c.getContext('2d'),gl=P.g3.canvas().getContext('webgl2');
    function paint(){
      f.last=performance.now();f._cam=null;f.camZ=null;f.eyeH=null;
      ctx.clearRect(0,0,c.width,c.height);I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||gl.isContextLost()||gl.getError())throw Error('渲染失败 '+(f._herr?.message||''));
    }
    async function photo(name){
      const r=I.rect(),cv=document.createElement('canvas');cv.width=r.vw;cv.height=r.vh;cv.getContext('2d').drawImage(c,-r.vx0,-r.vy0);
      await window.photo(name,cv.toDataURL('image/jpeg',.92).split(',')[1]);
    }
    function set(q,yaw,pitch){
      Object.assign(f,{auto:null,pose:null,swim:false,under:false,glide:false,air:false,fade:0,vz:0,work:null,wood:false,_cam:null,camZ:null,eyeH:null,yaw,pitch,aimT:-Infinity,mx:null,my:null,last:performance.now()});
      Object.assign(f.q,q);f.keys.clear();D.tick(1/60);f._cam=null;
    }
    function positions(id){
      const b=PP.DEST.B[id],z=b?.wl||0,ice=b?.ice,rows=[],spots=PP.DEST.local(id)?.spots||[];
      if(id==='home'){
        for(const [u,v] of [[22.6,9.6],[25,9.6],[27.1,9.4]]){set({u,v,z:0,lv:1},-Math.PI/2,-.54);const at=D.castAt(null,null,true);if(at)rows.push({q:{...f.q},yaw:f.yaw,pitch:f.pitch,at});}
        return rows;
      }
      function sample(u,v,yaw){
        if(!PP.DEST.inside(u,v,1,id)||rows.some(r=>Math.hypot(r.q.u-u,r.q.v-v)<2.4))return;
        const g=D.surf(u,v,PP.DEST.walkZ(id,u,v)+1.3);
        if(!isFinite(g.z)||g.z<z-.18||g.z>z+4.9||D.bodyHits(u,v,g.z,7.79))return;
        for(const a of Number.isFinite(yaw)?[yaw]:Array.from({length:16},(_,i)=>i*Math.PI/8)){
          for(const r of [3.1,4.5,2.2,5.8,1.6]){
            const tu=u+Math.cos(a)*r,tv=v+Math.sin(a)*r;
            if(!D.openWater(id,tu,tv,z,ice,.5))continue;
            const pitch=-Math.atan2((g.z+7.2-z)*1.155,2.83*r);
            set({u,v,z:g.z,lv:1},a,pitch);
            const at=D.castAt(null,null,false);
            if(!at||f.swim||f.air)continue;
            rows.push({q:{...f.q},yaw:a,pitch,at});return;
          }
        }
      }
      for(const it of spots)sample(it.u,it.v,it.yaw);
      for(let j=0;j<1900&&rows.length<4;j++){
        const u=3.12+(j*19%43),v=3.15+(Math.floor(j/43)*11%43);
        if(!b.wet||b.wet(u,v)||[0,1,2,3,4,5,6,7].some(i=>b.wet(u+Math.cos(i*Math.PI/4)*3.4,v+Math.sin(i*Math.PI/4)*3.4)))sample(u,v);
      }
      return rows;
    }
    window.ang={I,D,P,f,A,paint,photo,set,positions};return requested||['home',...PP.DEST.LIST.filter(k=>PP.DEST.B[k].wl!=null)];
  },ids);
  for(const id of groups){
    try{
      const sites=await page.evaluate(async id=>{
        const {I,D,f,positions,paint}=window.ang;
        PP.hud.close();if(f.fish)D.fish();await PP.HORIZON.prepare(id==='home'?null:id).ready;
        I.travel(id==='home'?null:id);D.rebuild();f.keys.clear();
        for(let j=0;j<16;j++)D.tick(1/30);
        const sites=positions(id);if(!sites.length)throw Error('没有真实钓位 '+id);
        for(const it of ['bait_worm','bait_blood','bait_lure','bait_shrimp'])PP.econ.give(it,6);
        window.ang.set(sites[0].q,sites[0].yaw,sites[0].pitch);
        paint();return sites;
      },id);
      if(sites.length<2)throw Error('通过的钓位少于两处');
      if(id==='home'){
        if(sites.length!==3||sites.some(r=>Math.abs(r.at.v-4)<1.17))throw Error('桥下或靠岸不能抛竿 '+JSON.stringify(sites));
        console.log('古池 '+JSON.stringify(sites.map(s=>[s.q.u,s.q.v,s.at.u,s.at.v])));
      }
      for(let i=0;i<2;i++){
        const site=sites[i];
        await page.evaluate(s=>{const {set,paint}=ang;set(s.q,s.yaw,s.pitch);paint();},site);
        const key=i===1&&id!=='home'?'e':'l';
        await page.keyboard.press(key);
        const bait=i===0?'worm':'lure',sel='.tidepick button[data-b="'+bait+'"]';
        if(!await page.locator(sel).count()){
          const diag=await page.evaluate(()=>({hot:ang.D.hot()?.k,at:ang.D.castAt(null,null,true),q:ang.f.q,ui:document.querySelector('.orb-pop')?.className}));
          throw Error('按 '+key+' 没有选饵 '+JSON.stringify(diag));
        }
        const clipped=await page.locator('.tidepick .sp-list').evaluate(list=>{
          const bounds=list.getBoundingClientRect();
          return [...list.querySelectorAll('button')].filter(el=>el.getBoundingClientRect().bottom>bounds.bottom+.5||el.getBoundingClientRect().top<bounds.top-.5).map(el=>el.textContent);
        });
        if(clipped.length)throw Error('饵料栏遮挡 '+JSON.stringify(clipped));
        if(id===groups[0]&&i===0)await page.screenshot({path:path.join(out,'bait.png')});
        const pt=await page.locator(sel).evaluate(el=>{
          el.scrollIntoView({block:'nearest'});
          const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
          if(!r.width||!r.height||el.disabled||!el.contains(document.elementFromPoint(x,y)))throw Error('饵料按钮被挡住 '+el.dataset.b);
          return {x,y};
        });
        await page.mouse.click(pt.x,pt.y);
        const before=await page.evaluate(async ({id,i,bait})=>{
          const {D,f,paint,photo}=ang,fish=f.fish;
          if(!fish||fish.bait!==bait||f.p.tool?.k!=='rod')throw Error('未抛竿 '+JSON.stringify({id,i,bait,q:f.q,at:D.castAt(null,null,true),fish:fish?.bait,actual:f.p.tool?.k}));
          const n=performance.now(),e=PP.econ.E();
          fish.t0=n-710;paint();fish.come=n-100;paint();fish.arrive=n-100;paint();
          if(i===0)await photo(id);
          const info={id,phase:fish.ph,species:fish.sp.id,kind:fish.kind,count:e.dex?.[fish.sp.id]?.n||0,uses:e.lureUses||8,worm:e.bag.bait_worm};
          if(i===0){if(fish.ph==='bite'){fish.biteEnd=performance.now()+2000;}else if(fish.ph!=='nibble')throw Error('试探时序错误 '+JSON.stringify(info));}
          else {
            for(let j=0;j<7&&fish.ph==='nibble';j++){fish.probe=performance.now()-100;paint();}
            if(fish.ph!=='bite')throw Error('咬钩时序错误 '+fish.ph);
            if(!PP.FISHDEX.lives(fish.sp,fish.kind))throw Error('跨物种');
          }
          return info;
        },{id,i,bait});
        await page.keyboard.press('e');
        const after=await page.evaluate(b=>{
          const e=PP.econ.E();return {ended:!ang.f.fish&&!ang.f.p.tool,n:e.dex?.[b.species]?.n||0,uses:e.lureUses||8,worm:e.bag.bait_worm};
        },before);
        const success=!!i||before.phase==='bite';
        if(!after.ended||after.n!==before.count+Number(success)||i&&after.uses!==(before.uses===1?8:before.uses-1)||!i&&after.worm!==before.worm-Number(success))throw Error(JSON.stringify({before,after}));
        if(success){
          const receipt=await page.evaluate(async ({id,i})=>{
            const {f,paint,photo}=ang,c=f.catchShow;
            if(!c?.size||!c.name||!c.reward||!c.water||!c.rare)throw Error('未生成鱼获签');
            c.t=performance.now()-490;paint();
            if(!c.image||f.aim||document.querySelector('.fishcard')||
              f.pops?.some(x=>x.tx?.includes('钓到了'))||document.body.textContent.includes('咬钩了！按 E'))throw Error('鱼获反馈重叠');
            if(i)await photo(id+'-catch');
            const {image,...r}=c;
            c.t=performance.now()-3170;paint();
            if(f.catchShow)throw Error('鱼获签没有收起');
            return r;
          },{id,i});
          if(receipt.id!==before.species)throw Error('鱼获种类错误');
          after.receipt=receipt;
        }
        rows.push({id,site,before,after});
      }
      console.log(id+' 实测钓位 '+sites.length);
    }catch(err){errors.push([id,err.message]);console.error(id,err.message.slice(0,275));}
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({rows,errors},null,2));
  }
  if(errors.length)throw Error('失败的场景 '+errors.map(([id])=>id).join(', '));
  return {groups,casts:rows.length};
}
runPlaytest(play,options).catch(e=>{console.error(e);process.exitCode=1;});
