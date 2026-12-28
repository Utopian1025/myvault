// node scripts/test-pixel-recovery.cjs [输出目录]
// 在禁止 GPU、SwiftShader、WebGL 的临时用户档下构建独立桌面小景，并核对返回极简时的透明区域。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),os=require('node:os');
try{os.setPriority(process.pid,os.constants.priority.PRIORITY_LOW);}catch{}
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href;
const dir=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/pixel-recovery');
assert(!fs.existsSync(path.join(dir,'report.json')),'此目录已有报告，请使用新的目录');
fs.mkdirSync(dir,{recursive:true});
const report={errors:[],scenes:[],desktop:[],checks:[],touches:[]};
const save=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
function check(ok,label,details){assert.ok(ok,label+' '+JSON.stringify(details??''));report.checks.push(label);save();}
async function minimal(page,label){
  await page.mouse.move(6,12);
  await page.waitForFunction(()=>PP.isMinimal()&&!PP.scene.active()&&PP.mainPet()?._stamp&&!PP.mainPet().doorBusy());
  await page.waitForTimeout(2350);
  await page.waitForFunction(()=>!PP.mainPet().bubble,null,{timeout:9000});
  const bytes=await page.screenshot({path:path.join(dir,label+'.png'),omitBackground:true});
  const row=await page.evaluate(async data=>{
    const im=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}));
    const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;
    const x=cv.getContext('2d');x.drawImage(im,0,0);im.close();
    const a=x.getImageData(0,0,cv.width,cv.height).data,p=PP.mainPet(),s=PP.G.S,dpr=cv.width/innerWidth;
    let pixels=0,lo=cv.width,hi=0,top=cv.height,bottom=0;
    for(let i=0;i<a.length;i+=4)if(a[i+3]){
      const u=(i>>2)%cv.width,v=Math.floor((i>>2)/cv.width);
      lo=Math.min(lo,u);hi=Math.max(hi,u);top=Math.min(top,v);bottom=Math.max(bottom,v);pixels++;
    }
    return {view:PP.curView(),width:(hi-lo+1)/dpr,height:(bottom-top+1)/dpr,actor:p.d.id,scale:s,pixels,
      near:lo/dpr<=p.x+10&&hi/dpr>=p.x-10&&Math.abs(bottom/dpr-p.y)<=15*s,count:PP.G.pets.length};
  },bytes.toString('base64'));
  report.desktop.push(row);
  check(row.count===1&&row.pixels>60&&row.near&&row.width<=43*row.scale&&row.height<=44*row.scale,
    label+' 桌面只显示动物附近像素',row);
}
// 从软件深度图取屋门与摆件上的可见像素，实际用鼠标点击。被路过的动物盖住时等它走开。
async function touch(page,key){
  let point;
  for(let tries=0;!point&&tries<8;tries++){
    point=await page.evaluate(key=>{
      const S=PP.scene,{L,g}=S.layout(),V=L.v;
      const target=key==='leave'?L.hots.find(h=>h.leave):V.parts.find(h=>h.home===key||h.action===key);
      if(!target)return null;
      const left=Math.ceil(target.x0*g.u),right=Math.floor(target.x1*g.u);
      const top=Math.ceil(g.y0+target.y0*g.u),bottom=Math.floor(g.y0+target.y1*g.u);
      const accepts=(x,y)=>{
        const h=S.hot(x,y);
        return h===target||target.home&&h?.home===target.home;
      };
      let fit=Infinity,aim=null;
      for(let y=top;y<=bottom;y+=2)for(let x=left;x<=right;x+=2){
        const score=Math.hypot(x-(left+right)/2,y-(top+bottom)/2);
        if(score>=fit||!accepts(x,y)||PP.G.pets.some(p=>p.hit(x,y))||
          PP.G.items.some(i=>!i.dead&&PP.itemShown(i)&&i.hit(x,y))||
          document.elementFromPoint(x,y)?.closest('.panel,.menu,.homepop,.sdock'))continue;
        const rank=score+(accepts(x+2,y)&&accepts(x-2,y)&&accepts(x,y-2)&&accepts(x,y+2)?0:90);
        if(rank<fit){aim={key,x,y,here:S.view(),inside:S.inside()};fit=rank;}
      }
      S.hot(0,0);return aim;
    },key);
    if(!point)await page.waitForTimeout(175);
  }
  assert(point,'找不到可见入口 '+key);
  await page.mouse.move(point.x,point.y);await page.mouse.click(point.x,point.y);
  report.touches.push(point);save();
}
async function collect(page,id){
  const s=await page.evaluate(()=>{
    const {L}=PP.scene.layout(),{cv,ms}=plates.get(L),v=L.v,w=cv.width,h=cv.height;
    const data=c=>c.getContext('2d').getImageData(0,0,w,h).data;
    const day=data(cv),night=data(L.cvN),colors=new Set();
    let area=0,diff=0,miss=0,picks=0;
    for(let i=0;i<w*h;i++)if(v.opaque[i]){
      const k=i*4;area++;
      if(!day[k+3]||!night[k+3])miss++;
      if(day[k]!==night[k]||day[k+1]!==night[k+1]||day[k+2]!==night[k+2])diff++;
      colors.add((day[k]<<16)+(day[k+1]<<8)+day[k+2]);
      if(v.pick?.[i])picks++;
    }
    const parts=v.parts.filter(p=>p.n);
    const names=parts.map(p=>p.home||p.tip||p.kind).filter(Boolean);
    const aligned=parts.every(p=>Number.isFinite(p.x0+p.y0+p.x1+p.y1)&&p.x1>p.x0&&p.y1>p.y0);
    const again=PP.scene.layout().L;
    return {name:L.scene,ms,w,h,area,diff,miss,colors:colors.size,parts:parts.length,picks,names,aligned,
      pets:PP.G.pets.length,homes:L.homes.length,spots:Object.keys(L.spots),stable:again===L,
      day:cv.toDataURL(),night:L.cvN.toDataURL()};
  });
  for(const k of ['day','night']){
    fs.writeFileSync(path.join(dir,id+'-'+k+'.png'),Buffer.from(s[k].split(',')[1],'base64'));delete s[k];
  }
  report.scenes.push(s);
  check(s.stable&&s.area>.06*s.w*s.h&&s.miss===0&&s.colors>90&&s.diff>s.area*.3,id+' 地台可见、昼夜分明且底图可复用',s);
  check(s.aligned&&(!s.parts||s.picks>=s.parts),id+' 可点表面与实物像素相符',s);
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    args:['--disable-background-networking','--disable-gpu','--disable-webgl','--disable-software-rasterizer']});
  const page=await browser.newPage({viewport:{width:984,height:664},deviceScaleFactor:1.25});
  await page.route(/^https?:/i,r=>r.abort());
  page.on('pageerror',e=>{report.errors.push(e.stack);save()});
  try{
    await page.goto(url);
    await page.waitForFunction(()=>window.PP?.started&&PP.mainPet()?._stamp);
    await page.evaluate(()=>{Object.assign(PP.G.save.settings,{quiet:true,autoQuiet:false,sound:false});PP.F.syncQuiet(true);});
    await minimal(page,'before');
    const start=await page.evaluate(()=>{
      const {VSCENE,SCENES,G,scene,g3}=PP;
      const build=VSCENE.build;window.plates=new WeakMap();
      VSCENE.build=(...args)=>{
        const t=performance.now(),r=build(...args);
        plates.set(r.lay,{cv:r.cv,ms:Math.round((performance.now()-t)*10)/10});return r;
      };
      const inactive=!scene.active(),gl=g3.ok();
      Object.assign(G.save.settings,{seasonFix:'spring',weather:'clear'});
      PP.env.invalidate();PP.setView('band',true);
      return {ids:Object.keys(SCENES),gl,inactive};
    });
    check(!start.gl&&start.inactive,'无 WebGL，主动打开前未进入小景',start);
    for(const id of start.ids){
      await page.evaluate(k=>PP.scene.go(k),id);
      await page.waitForFunction(k=>PP.scene.view()===k&&PP.scene.layout()?.scene===k,id,{timeout:8000});
      await collect(page,id);
      if(['forest','lake','sea','snow'].includes(id)){
        await page.waitForTimeout(540);
        await page.screenshot({path:path.join(dir,id+'-live.png'),omitBackground:true});
      }
    }
    check(report.scenes.some(s=>s.picks>100&&s.homes>0),'地表保留实物入口');
    const {sp,home}=await page.evaluate(()=>{
      const sp=PP.mainPet().d.species,home=PP.HAB[sp].home;PP.scene.go(home);return {sp,home};
    });
    await page.waitForFunction(k=>PP.scene.view()===k&&PP.scene.layout()?.scene===k,home);
    await page.waitForTimeout(720);await touch(page,sp);
    await page.locator('.homepop[data-sp="'+sp+'"] [data-a="in"]').click({timeout:5000});
    await page.waitForFunction(sp=>PP.scene.inside()===sp,sp,{timeout:6000});
    await page.waitForTimeout(720);
    await collect(page,'home-'+sp);
    await page.screenshot({path:path.join(dir,'home.png'),omitBackground:true});
    for(const action of ['eat','play','bed','treasure']){
      await touch(page,action);
      await page.waitForFunction(a=>PP.scene.layout().L.v.pulse?.part.action===a,action,{timeout:3000});
      check(await page.evaluate(sp=>PP.scene.inside()===sp&&!PP.ANGLING?.active?.()&&
        !document.querySelector('.homepop,.tidepick'),sp),'实点 '+action+' 未误触钓鱼或离开');
      await page.waitForTimeout(300);
    }
    await page.screenshot({path:path.join(dir,'treasure.png'),omitBackground:true});
    await touch(page,'leave');await page.waitForFunction(()=>!PP.scene.inside(),null,{timeout:5000});
    check(await page.evaluate(k=>PP.scene.view()===k&&!!PP.scene.layout().L.v.opaque?.includes(1),home),'出门恢复原地与地面');
    // 上面是在禁用 WebGL 的浏览器实点。以下仅用同一临时页的接口桩模拟几种间歇性故障。
    report.faults=await page.evaluate(()=>{
      const {scene:S,g3}=PP,{ok,lost,draw,upload,release}=g3;
      const sample=()=>{
        const {L}=S.layout(),cv=plates.get(L).cv,{cw,ch}=L.v;
        const rgba=cv.getContext('2d').getImageData(0,0,cw,ch).data;
        let pixels=0;for(let i=3;i<rgba.length;i+=4)if(rgba[i])pixels++;
        return {pixels,area:L.v.opaque.reduce((a,n)=>a+n,0),picks:L.v.pick.filter(Boolean).length};
      };
      const cases=[{reason:'nativeOff',...sample()}];
      try{
        const blank=document.createElement('canvas');
        for(const reason of ['uploadLost','nightLost','emptyDepth','unrelated']){
          const state={reason,upload:0,draw:0,release:0,lost:false};
          g3.ok=()=>true;g3.lost=()=>state.lost;
          g3.upload=()=>{
            state.upload++;
            if(reason==='uploadLost'){state.lost=true;throw Error('simulated lost');}
            return {reason};
          };
          g3.release=m=>{if(m.reason===reason)state.release++;};
          g3.draw=(_meshes,o)=>{
            state.draw++;
            if(reason==='unrelated')throw Error('unrelated');
            if(reason==='nightLost'&&o.lit===1){state.lost=true;return null;}
            blank.width=o.w;blank.height=o.h;return blank;
          };
          S.invalidate();
          try{Object.assign(state,sample());}
          catch(e){if(reason!=='unrelated'||e.message!=='unrelated')throw e;state.forwarded=true;}
          cases.push(state);
        }
      }finally{Object.assign(g3,{ok,lost,draw,upload,release});S.invalidate();}
      cases.push({reason:'restored',...sample()});
      return cases;
    });
    const [off,upload,night,empty,other,restored]=report.faults;
    check([upload,night,empty,restored].every(c=>c.pixels===off.pixels&&c.area===off.area&&c.picks===off.picks),
      '上传失败、夜景中断、空深度及还原接口后，地形与拾取范围不丢',report.faults);
    check(upload.release===0&&upload.draw===0&&night.release===1&&night.draw===2&&empty.release===1&&empty.draw===3&&
      other.release===1&&other.forwarded,'仅释放已取得的网格，未吞掉其他渲染故障',report.faults);
    await page.evaluate(()=>PP.setView('top',true));
    await page.waitForTimeout(2500);
    await minimal(page,'after');
    check(report.desktop[0].actor===report.desktop[1].actor,'进入并离开独立小景后身份不变');
    assert.deepEqual(report.errors,[]);report.passed=true;
    console.log('passed',report.checks.length,report.scenes.length);
  }catch(e){
    report.issue=e.stack;
    await page.screenshot({path:path.join(dir,'failure.png'),omitBackground:true});throw e;
  }finally{save();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
