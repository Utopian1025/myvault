// node scripts/test-angling.cjs ../Desktopia-evidence/waters [home,metro,...] [--float] [--sky] [--reticle] [--canopy]
// 只移动测试相机到真实岸格并快进等待时间。实际水域求交、遮挡、鼠标选饵、抛竿和鱼获结算使用游戏代码。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/angling');
const ids=process.argv[3]?.split(',')||null;
const release=process.argv.includes('--release')||process.argv.includes('--moon');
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
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('WebGL 2');
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    const env=P.env.get();P.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    P.G.save.flags.journalWelcome=1;
    if(!P.JOURNEY.enter(true))throw Error('无法展开世界');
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
        // 老方池横桥已经撤去。保留原来的三个玩家落点，逐个检查新岸线、礁石、浮漂净空和真实投竿视线。
        const C=PP.CITY,{u0,u1,v0,v1}=C.POND;
        let shore=0,blocked=0;
        for(const [x,y] of C.SHORE){
          if(D.openWater('home',x,y,C.WL))throw Error('石岸上的水线不能落漂');
          shore++;
        }
        for(let x=u0;x<u1;x+=.12)for(let y=v0;y<v1;y+=.12){
          if(C.inPond(x,y,-.32)&&!D.openWater('home',x,y,C.WL))blocked++;
        }
        if(shore<16||!blocked)throw Error('没有测到岸边和水内的真实障碍');
        for(const [u,v] of [[22.6,9.6],[25,9.6],[27.1,9.4]]){
          set({u,v,z:0,lv:1},-Math.PI/2,-.54);
          const at=D.castAt(null,null,true);
          if(!at||f.swim||f.air)throw Error('岸边不能站稳抛竿 '+JSON.stringify({u,v,q:f.q,at}));
          if(!C.inPond(at.u,at.v,-.32)||!D.openWater('home',at.u,at.v,at.z)||
             !D.clearCast(at.u,at.v,at.z,false)||at.z!==C.WL||at.clearDepth<=0)
            throw Error('浮漂落点没有足够净空 '+JSON.stringify(at));
          rows.push({q:{...f.q},yaw:f.yaw,pitch:f.pitch,at,shore,blocked});
        }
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
    function checkBite(fish){
      const H=P.FISHERY,env=H.place(fish.scene,fish);
      if(fish.body.cm>H.room(env,fish.sp))throw Error('超出生境上限');
      const report={id:fish.body.id,size:fish.body.cm,u:fish.u,v:fish.v,depth:env.depth,sweep:fish.sweep,phases:[],vertices:0};
      if(fish.ice||!H.animal(fish.sp)){
        if(fish.lane)throw Error('杂物或冰面出现追饵鱼');
        return report;
      }
      if(!fish.lane||fish.lane.length<fish.len*.47)throw Error('缺少能容下这条鱼的通道 '+JSON.stringify(report));
      const {ph,nibT,fleeT}=fish,span=fish.arrive-fish.come;
      let surface=Infinity,bed=Infinity;
      const here=performance.now();
      try{
        for(const [key,n,t,step] of [['come',9,fish.come,span/8],['nibble',6,here,81],['bite',4,here,152],['flee',13,here,182]]){
          report.phases.push(key);
          fish.ph=key;fish.nibT=fish.fleeT=here;
          for(let j=0;j<n;j++){
            const now=t+j*step,q=D.fishBite(now);
            if(!q||q.id!==fish.body.id||Math.abs(q.len*45-report.size)>.001)throw Error('图鉴与追饵鱼不符');
            const m=new P.g3.Mesh();
            P.AQUA.put(m,q.id,q.u,q.v,q.z,q.yaw,q.len,P.AQUA.bitePose(q,now/1000));
            if(!m.p.length)throw Error('鱼体不可见');
            // 每个顶点查实心体素。实地水深开销高，另查头尾与体侧的极点、每 79 个顶点及中心。
            const ends=[0,0,0,0,0,0];
            for(let k=0;k<m.p.length;k+=3){
              const u=m.p[k],v=m.p[k+1],z=m.p[k+2];
              surface=Math.min(surface,fish.z-z);
              if(!Number.isFinite(u+v+z)||D.col(u,v,z-.01,z).length)throw Error('鱼体穿过实心面 '+JSON.stringify({key,j,q,u,v,z,report}));
              for(let h=0;h<3;h++){
                if(m.p[k+h]<m.p[ends[h]+h])ends[h]=k;
                if(m.p[k+h]>m.p[ends[h+3]+h])ends[h+3]=k;
              }
              if(k%237===0)ends.push(k);
            }
            for(const k of ends){
              const x=m.p[k],y=m.p[k+1],z=m.p[k+2];
              const depth=fish.scene==='home'?fish.z-P.CITY.groundZ(x,y):P.DEST.depth(fish.scene,x,y);
              bed=Math.min(bed,z-fish.z+depth);
              if(!D.waterAt(x,y)||surface<0||bed<-.001)throw Error('追鱼离水或穿底 '+JSON.stringify({x,y,z,depth,surface,bed,key,j,q,report}));
            }
            report.vertices+=m.p.length/3;
          }
        }
      }finally{Object.assign(fish,{ph,nibT,fleeT});}
      return {...report,surface,bed,run:fish.lane.length};
    }
    // 可选实拍，使用原钓点和正常抛投的对象。只延长当前鱼讯供取景，视角、风力和时间随后交还给本次起竿。
    async function observeFloat(id,i,sky){
      const aqua=P.AQUA,draw=aqua.bobber,settings=P.G.save.settings,dist=settings.fpDist;
      const camD=f.camD,orbit=f.orbit,start=performance.now(),fish=f.fish,windEnv=P.env.get;
      const phase=fish.ph,key=phase==='bite'?'biteEnd':'probe',end=fish[key];
      const views=[],plan=i===0?[['north',0,0,0,.84,-1.46],['follow',5,null,0,.24,-2.51],['over',4,.48,-1.182,.57,1.32],['side',5,-1.45,-1.079,.71,-.44],['low',5,-.88,-.288,.87,2.86]]:[['dip',0,0,0,.75,.22]];
      if(sky&&i===0)plan.splice(2,0,['ice-dusk',8,null,0,.312,-1.52,'dusk',0],
        ['ice-night',14,null,0,.291,-2.437,'night',0],['ice-gust',7,null,0,.933,1.044,'day',1]);
      fish[key]=start+20000;
      try{
        for(const [name,d,turn,pitch,wind,yaw,light='day',snow=0] of plan){
          settings.fpDist=f.camD=d;f.orbit=d&&turn!=null?{yaw:f.yaw+turn,pitch}:null;
          P.env.get=()=>({...windEnv(),time:{...windEnv().time,phase:light},fx:{wind,snow}});
          let shape=null;
          aqua.bobber=(m,b,t,o)=>{
            const begin=m.p.length;
            draw(m,b,t,{...o,windYaw:yaw});
            shape={...b,triangles:(m.p.length-begin)/9};
          };
          paint();
          if(!shape||shape.ph!==phase||shape.triangles<240||fish!==f.fish||!f._cam)throw Error('浮漂丢失或提前结束 '+JSON.stringify(shape));
          const {yaw:dir,eye,pitch:tilt,third,fov,floatAim}=f._cam;
          const look=f._floatView?.look;
          if(turn&&floatAim)throw Error('手动环看仍有自动浮漂对焦');
          views.push({name,light,snow,wind,yaw,dir,eye,tilt,third,fov,floatAim,arc:look&&[look.turn,look.dip,look.reach],shape});await photo(id+'-'+name);
        }
      }finally{
        P.env.get=windEnv;aqua.bobber=draw;settings.fpDist=dist;f.camD=camD;f.orbit=orbit;
        fish[key]=end+(performance.now()-start);paint();
      }
      return views;
    }
    window.ang={I,D,P,f,A,paint,photo,set,positions,checkBite,observeFloat};return requested||['home',...PP.DEST.LIST.filter(k=>PP.DEST.B[k].wl!=null)];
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
        if(sites.length!==3||new Set(sites.map(s=>s.at.u.toFixed(1))).size!==3)throw Error('未保留三处独立落漂水面 '+JSON.stringify(sites));
        console.log('林间泉 '+JSON.stringify(sites.map(s=>[s.q.u,s.q.v,s.at.u,s.at.v])));
      }
      for(let i=0;i<(release&&id==='home'?3:2);i++){
        const site=sites[i];
        await page.evaluate(s=>{const {set,paint}=ang;set(s.q,s.yaw,s.pitch);paint();},site);
        const key=i===1&&id!=='home'?'e':'l';
        await page.keyboard.press(key);
        const bait=i===0?'worm':i===1?'lure':'blood',sel='.tidepick button[data-b="'+bait+'"]';
        if(!await page.locator(sel).count()){
          const diag=await page.evaluate(()=>({hot:ang.D.hot()?.k,at:ang.D.castAt(null,null,true),q:ang.f.q,ui:document.querySelector('.orb-pop')?.className}));
          throw Error('按 '+key+' 没有选饵 '+JSON.stringify(diag));
        }
        const clipped=await page.locator('.tidepick .sp-list').evaluate(list=>{
          const bounds=list.getBoundingClientRect();
          return [...list.querySelectorAll('button')].filter(el=>el.getBoundingClientRect().bottom>bounds.bottom+.5||el.getBoundingClientRect().top<bounds.top-.5).map(el=>el.textContent);
        });
        if(clipped.length)throw Error('饵料栏遮挡 '+JSON.stringify(clipped));
        if(id===groups[0]&&i===0){
          // 本测试停了 RAF。用真正的菜单帧重画一次，让水面与选饵一起出现，避免沿用上帧的 H 提示。
          await page.evaluate(()=>ang.paint());
          await page.screenshot({path:path.join(out,'bait.png'),animations:'disabled'});
        }
        if(i===2){
          const box=page.locator('.tidepick input[data-release]');
          await box.check();
          if(!await box.isChecked())throw Error('没有勾选这竿放流');
          await require('./seed-moonfish.cjs')(page,id,'medaka');
        }
        const pt=await page.locator(sel).evaluate(el=>{
          el.scrollIntoView({block:'nearest'});
          const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
          if(!r.width||!r.height||el.disabled||!el.contains(document.elementFromPoint(x,y)))throw Error('饵料按钮被挡住 '+el.dataset.b);
          return {x,y};
        });
        await page.mouse.click(pt.x,pt.y);
        const sample=i===2?await page.evaluate(()=>window.qaBaitSample):null;
        if(i===2&&!(sample?.depth>0&&sample.sample>0))throw Error('放流没有按实际水深选鱼');
        const before=await page.evaluate(async ({id,i,bait,floats,sky})=>{
          const {D,f,paint,photo}=ang,fish=f.fish;
          if(!fish||fish.bait!==bait||f.p.tool?.k!=='rod')throw Error('未抛竿 '+JSON.stringify({id,i,bait,q:f.q,at:D.castAt(null,null,true),fish:fish?.bait,actual:f.p.tool?.k}));
          const n=performance.now(),e=PP.econ.E();
          fish.t0=n-710;paint();const journey=fish.arrive-fish.come;
          fish.come=n-100-journey;paint();fish.arrive=n-100;paint();
          if(i===0)await photo(id);
          const info={id,probe:ang.checkBite(fish),phase:fish.ph,species:fish.sp.id,kind:fish.kind,count:e.dex?.[fish.sp.id]?.n||0,uses:e.lureUses||8,worm:e.bag.bait_worm,blood:e.bag.bait_blood,minnow:e.bag.bait_minnow||0,fresh:e.bag.fish_fresh||0};
          if(i===0){if(fish.ph==='bite'){fish.biteEnd=performance.now()+2000;}else if(fish.ph!=='nibble')throw Error('试探时序错误 '+JSON.stringify(info));}
          else {
            for(let j=0;j<7&&fish.ph==='nibble';j++){fish.probe=performance.now()-100;paint();}
            if(fish.ph!=='bite')throw Error('咬钩时序错误 '+fish.ph);
            if(!PP.FISHDEX.lives(fish.sp,fish.kind))throw Error('跨物种');
          }
          if(floats&&i<2)info.float=await ang.observeFloat(id,i,sky);
          return info;
        },{id,i,bait,floats:process.argv.includes('--float'),sky:process.argv.includes('--sky')});
        await page.keyboard.press('e');
        const after=await page.evaluate(b=>{
          const e=PP.econ.E();return {ended:!ang.f.fish&&!ang.f.p.tool,n:e.dex?.[b.species]?.n||0,uses:e.lureUses||8,worm:e.bag.bait_worm,blood:e.bag.bait_blood,minnow:e.bag.bait_minnow||0,fresh:e.bag.fish_fresh||0};
        },before);
        const success=!!i||before.phase==='bite';
        if(!after.ended||after.n!==before.count+Number(success)||i===1&&after.uses!==(before.uses===1?8:before.uses-1)||!i&&after.worm!==before.worm-Number(success))throw Error(JSON.stringify({before,after}));
        if(i===2&&(before.species!=='medaka'||after.blood!==before.blood-1||after.fresh!==before.fresh||after.minnow!==before.minnow))throw Error('青鳉消耗或放流异常 '+JSON.stringify({before,after}));
        if(success){
          const receipt=await page.evaluate(async ({id,i})=>{
            const {f,paint,photo}=ang,c=f.catchShow;
            if(!c?.size||!c.name||!c.reward||!c.water||!c.rare)throw Error('未生成鱼获签');
            c.t=performance.now()-490;paint();
            if(!c.image||f.aim||document.querySelector('.fishcard')||
              f.pops?.some(x=>x.tx?.includes('钓到了'))||document.body.textContent.includes('咬钩了！按 E'))throw Error('鱼获反馈重叠');
            if(i)await photo(id+(i===2?'-release':'-catch'));
            const {image,...r}=c;
            c.t=performance.now()-3170;paint();
            if(f.catchShow)throw Error('鱼获签没有收起');
            return r;
          },{id,i});
          if(receipt.id!==before.species||receipt.size!==before.probe.size)throw Error('鱼获种类或尺寸错误');
          if(i===2&&(receipt.water!=='林间泉'||!receipt.reward.includes('已放流')||receipt.reward.includes('鲜鱼')))throw Error('放流签错误 '+JSON.stringify(receipt));
          after.receipt=receipt;
        }
        rows.push({id,site,before,after,sample});
      }
      if(id===groups.at(-1)&&process.argv.includes('--reticle'))await require('./angler-reticle.cjs')(page,out,id,sites[0]);
      console.log(id+' 实测钓位 '+sites.length);
    }catch(err){errors.push([id,err.message]);console.error(id,err.message.slice(0,275));}
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({rows,errors},null,2));
  }
  if(errors.length)throw Error('失败的场景 '+errors.map(([id])=>id).join(', '));
  return {groups,casts:rows.length};
}
runPlaytest(play,options).catch(e=>{console.error(e);process.exitCode=1;});
