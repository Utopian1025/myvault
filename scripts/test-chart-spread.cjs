// node scripts/test-chart-spread.cjs OUT [all|metro|home1|garden|...] [--edges|--narrow] [--offsets] [--inspect]
// 用正式的画布、真实的 Tab 和指针。另测字号、各页标签与密集区域，避免引导线跨过邻近门牌。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,name='metro',...opts]=process.argv.slice(2);
const inspect=opts.includes('--inspect');
assert(out,'请指定独立证据目录');fs.mkdirSync(out,{recursive:true});
const home=name.startsWith('home'),id=home?null:name,level=home?Number(name.slice(4)||1):1;
if(home)assert([0,1,2,3].includes(level));
runPlaytest(async page=>{
  if(name==='all')return allSheets(page);
  const report={name,inspect,pages:[],issues:[],frames:[]};
  const file=k=>path.join(out,name+'-'+k);
  const shot=async k=>{
    await page.screenshot({path:file(k+'.png'),omitBackground:true});
    report.frames.push(k);
  };
  const point=b=>[b[0]+b[2]*.5,b[1]+b[3]*.5];
  await page.evaluate(id=>{
    const P=window.PP,I=P.isle;
    if(!P.g3.init())throw Error('需要 WebGL2');
    Object.assign(P.G.save.settings,{fpMouse:false,fpFull:true,fpKeysHide:true,fpDist:0,fpAdaptive:false,fpMap:true});
    P.season=()=>'summer';
    P.setView('isle');I.sync();I.fpStart();if(id)I.travel(id);
    const s=I.fpState();s.mx=s.my=null;s.freeMouse=false;
  },id);
  const wait=async pred=>page.waitForFunction(pred,undefined,{timeout:65000});
  await page.waitForFunction(id=>(PP.isle.dest()||null)===id&&PP.isle.fpDebug.warmSt().vox,id,{timeout:65000});
  await page.evaluate(async ([id,lv])=>{await Promise.all([document.fonts.ready,PP.ATLAS.warm(id,lv).ready]);},[id,level]);
  const idle=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
  const wide=()=>wait(()=>PP.isle.fpDebug.mapState()?.links?.length>0);
  const closed=()=>wait(()=>!PP.isle.fpDebug.mapState());
  const control=async key=>{
    const c=await page.evaluate(key=>PP.isle.fpDebug.mapState()?.controls?.find(b=>b[4]===key),key);
    assert(c,'未出现 '+key);await page.mouse.click(...point(c));await idle();
  };
  const floor=async()=>{
    if(!home)return;
    const b=await page.evaluate(t=>PP.isle.fpDebug.mapState().tabs.find(b=>b[4]===t),level);
    assert(b,'缺少层级 '+level);await page.mouse.click(...point(b));
    await page.waitForFunction(lv=>PP.isle.fpDebug.mapState()?.lv===lv&&PP.isle.fpDebug.mapState()?.r,level);
    await idle();
  };
  if(opts.includes('--narrow'))return narrow(page,{shot,wait,idle,floor,control,closed,wide,report});
  await idle();await shot('street');
  // 左上角小图也是地图入口。折起后用另一个键进入，确保不是仅在工具内绘制。
  const radius=await page.evaluate(()=>PP.ATLAS.miniSize(innerWidth,innerHeight)*.5);
  await page.mouse.click(16+radius,16+radius);
  await wide();await floor();await idle();await shot('folio');
  await page.keyboard.press('Tab');await closed();
  await page.keyboard.press('m');await wide();await floor();
  if(id==='metro'){
    await control('shelf:trade');
    // 切换分册后旧热区会立刻失效，新的行要随下一次实际绘制出现。
    await wait(()=>PP.isle.fpDebug.mapState()?.shelf==='trade');await wide();
  }
  const link=await page.evaluate(()=>{
    const m=PP.isle.fpDebug.mapState(),b=m.links.find(p=>p.p.address?.pk)||m.links[1]||m.links[0];
    return {x:b.x+b.w/2,y:b.y+b.h/2,t:b.p.t};
  });
  await page.mouse.move(link.x,link.y);
  await page.waitForFunction(t=>PP.isle.fpDebug.mapState()?.hover?.t===t,link.t,{timeout:10000});
  await idle();await shot('hover');
  await control('in');await wait(()=>{const m=PP.isle.fpDebug.mapState();return m?.z>1&&m.r;});await idle();
  await shot('zoom');await control('home');await wide();
  await page.keyboard.press('Tab');await closed();
  await page.setViewportSize({width:380,height:510});
  await idle();await shot('small-street');await page.keyboard.press('Tab');
  await wait(()=>PP.isle.fpDebug.mapState()?.controls?.some(t=>t[4]==='list'));
  await floor();await idle();await shot('phone');
  await control('list');await wide();await shot('contents');
  await page.keyboard.press('Escape');await closed();
  await page.setViewportSize({width:790,height:530});await idle();
  Object.assign(report,await page.evaluate(surveySheets,level));
  return writeReport(name,report,false);
},{viewport:{width:1112,height:720},async setup(page){
  if(name==='all')await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(err=>{console.error(err);process.exitCode=1;});

// 窗口还会留出桌宠栏的高度。直接缩放真实页面核对可见区域，与离线测图大小分开。
async function narrow(page,{shot,wait,idle,floor,control,closed,wide,report}){
  report.sizes=[];report.rapid=[];
  for(const [width,height] of [[344,258],[277,181],[380,510]]){
    await page.setViewportSize({width,height});await idle();await shot(width+'-street');
    await page.keyboard.press('m');await wait(()=>PP.isle.fpDebug.mapState()?.controls?.some(t=>t[4]==='list'));
    await floor();await idle();await shot(width+'-map');
    await control('list');await wide();await idle();await shot(width+'-list');
    const size=await page.evaluate(()=>{
      const m=PP.isle.fpDebug.mapState(),r=m.r;
      const controls=[m.close,...m.controls,...m.tabs,...m.links.map(b=>[b.x,b.y,b.w,b.h,b.p.t])];
      const [x,y,w,h]=m.frame;
      const cut=controls.filter(([x,y,w,h])=>x<0||y<0||x+w>innerWidth||y+h>innerHeight);
      return {width:innerWidth,height:innerHeight,frame:m.frame,map:[r.x,r.y,r.w,r.h],cut};
    });
    report.sizes.push(size);
    await page.keyboard.press('Escape');await closed();
    // Esc 收起目录后，焦点必须立即回到地图快捷键，不能跳到隐藏的菜单。
    await page.keyboard.press('Tab');await wait(()=>PP.isle.fpDebug.mapState()?.r);
    await page.keyboard.press('m');await closed();size.keyboard=true;
  }
  if(name==='metro')for(const mode of ['list-in','list-out','margin-out','zoom-in','zoom-twice','shelf','shelf-page']){
    if(mode.startsWith('shelf')){await page.setViewportSize(mode==='shelf'?{width:900,height:546}:{width:277,height:181});await idle();}
    await page.keyboard.press('m');await wait(()=>PP.isle.fpDebug.mapState()?.r?.labels?.length);
    if(mode.endsWith('-out')||mode==='shelf-page'){await control('list');await wide();}
    const test=await page.evaluate(async mode=>{
      const raf=window.requestAnimationFrame.bind(window),pending=[];
      window.requestAnimationFrame=fn=>pending.push(fn);
      await new Promise(resolve=>raf(resolve));
      window.resumeChart=()=>{window.requestAnimationFrame=raf;pending.forEach(fn=>raf(fn));};
      const m=PP.isle.fpDebug.mapState(),r=m.r;
      const key=mode.startsWith('shelf')?'shelf:trade':mode.startsWith('zoom')?'in':'list';
      const b=m.controls.find(a=>a[4]===key);
      const next=m.controls.find(b=>b[4]==='next');
      const marker=mode==='shelf-page'?(next&&{x:next[0],y:next[1],w:next[2],h:next[3],p:{t:'下一页'}}):mode.endsWith('-out')?m.links[0]:r.labels.find(l=>l.p.address?.pk);
      if(!b||!marker)throw Error('找不到地名或控件 '+mode);
      // 点击目录外的页边也会收起目录。不能让第二次点击命中已关闭的行。
      const ctrl=mode==='margin-out'?[m.frame[0]+3,m.frame[1]+m.frame[3]*.5]:[b[0]+b[2]*.5,b[1]+b[3]*.5];
      return {mode,key,ctrl,tap:[marker.x+marker.w*.5,marker.y+marker.h*.5],what:marker.p.t};
    },mode);
    await page.mouse.click(...test.ctrl);
    if(mode==='zoom-twice')await page.mouse.click(...test.ctrl);
    await page.mouse.click(...test.tap);
    const result=await page.evaluate(()=>{
      const I=PP.isle,m=I.fpDebug.mapState(),f=I.fpState();
      const info={active:!!m,z:m?.z,open:m?.open,page:m?.page,shelf:m?.shelf,walking:!!(f.auto||f.mapGoal),went:f.mapGoal?.address?.id||f.auto?.address?.id};
      if(m)I.fpDebug.mapToggle();
      // 只在失败后清除这次错误的测试路径，下一组从同一点重试。
      if(info.walking)f.auto=f.mapGoal=null;
      window.resumeChart();return info;
    });
    report.rapid.push({...test,...result});await idle();
  }
  if(name==='garden')report.beds=await gardenTargets(page,{idle,shot,wait});
  const failures=report.rapid.filter(t=>!t.active||t.walking||
    (t.mode==='list-in'&&!t.open)||(t.mode.endsWith('-out')&&t.open)||(t.mode==='zoom-in'&&!(t.z>1))||
    (t.mode==='zoom-twice'&&Math.abs(t.z-1.32*1.32)>.001)||(t.mode.startsWith('shelf')&&(t.shelf!=='trade'||t.page!==0)));
  fs.writeFileSync(path.join(out,name+'-window.json'),JSON.stringify(report,null,2));
  if(!inspect){
    assert.equal(failures.length,0,'切换期间命中旧目标 '+JSON.stringify(failures));
    assert(report.sizes.every(q=>!q.cut.length),'窗口裁掉控件');
  }
  return {sizes:report.sizes,rapid:report.rapid.length,failures:failures.length};
}

// 在实机最矮视口上复现困难选址。原画幅中菜床互相只隔约 5 像素，目录和真实滚轮缩放
// 应当都能选到。用同一帧里的 D.mapClick 读取选择结果，避免走路调度覆盖待行目标。
async function gardenTargets(page,{idle,shot,wait}){
  await page.setViewportSize({width:277,height:181});await idle();
  await page.keyboard.press('m');await wait(()=>PP.isle.fpDebug.mapState()?.r);
  const directory=await page.evaluate(()=>{
    const I=PP.isle,D=I.fpDebug,f=I.fpState(),c=document.createElement('canvas');
    const [x,y,w,h]=D.mapState().frame;
    c.width=2*x+w;c.height=2*y+h;D.mapToggle();
    const g=c.getContext('2d');
    const draw=()=>{D.mapRender(g,c.width,c.height);return D.mapState();};
    const hit=(m,k)=>{
      const b=m.controls.find(a=>a[4]===k);
      if(!b)throw Error('目录缺少 '+k);
      D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);return draw();
    };
    return PP.COUNTRY.sites('garden').filter(p=>p.kind==='plot').map(site=>{
      D.mapToggle();
      let m=hit(draw(),'list'),page=1;
      while(!m.links.some(b=>b.p.site===site)&&page<m.pages){m=hit(m,'next');page++;}
      const l=m.links.find(b=>b.p.site===site);
      if(!l)throw Error('没有地块 '+site.i);
      D.mapClick(l.x+l.w/2,l.y+l.h/2);
      if(D.mapState()||f.mapGoal?.site!==site)throw Error('点目录走错地块 '+site.i);
      f.mapGoal=null;
      return {i:site.i,page};
    });
  });
  assert.equal(directory.length,6);
  await page.keyboard.press('m');await wait(()=>PP.isle.fpDebug.mapState()?.r);
  const origin=await page.evaluate(()=>{
    const m=PP.isle.fpDebug.mapState(),r=m.r,b=m.stops.filter(p=>p.site?.kind==='plot');
    return [b.reduce((n,p)=>n+r.X(p.u),0)/b.length,b.reduce((n,p)=>n+r.Y(p.v),0)/b.length];
  });
  await page.mouse.move(...origin);
  for(let i=0;i<7;i++){await page.mouse.wheel(0,-110);await idle();}
  await shot('277-crops');
  const magnified=await page.evaluate(()=>{
    const f=PP.isle.fpDebug,m=f.mapState(),r=m.r,fp=PP.isle.fpState();
    const canvas=document.createElement('canvas'),[left,top,w,h]=m.frame;
    canvas.width=2*left+w;canvas.height=2*top+h;
    const g=canvas.getContext('2d'),mx=fp.mx,my=fp.my;
    const beds=m.stops.filter(p=>p.site?.kind==='plot');
    const tests=beds.map(p=>{
      const x=r.X(p.u),y=r.Y(p.v),misses=[];
      for(let j=0;j<16;j++){
        const u=x+5*Math.cos(j*Math.PI/8),v=y+5*Math.sin(j*Math.PI/8);
        const q=PP.ATLAS.labelAt(r,u,v)||PP.ATLAS.nearest(r,m.stops,u,v);
        if(u<r.x||u>r.x+r.w||v<r.y||v>r.y+r.h||q?.site!==p.site)misses.push(j);
      }
      fp.mx=x;fp.my=y;f.mapRender(g,canvas.width,canvas.height);
      const note=m.workNote;
      if(!note)throw Error('小窗地块缺少边签 '+p.site.i);
      const [l,t,w,h]=note;
      for(const b of beds){
        const a=r.X(b.u),c=r.Y(b.v);
        if(a>l-5&&a<l+w+5&&c>t-5&&c<t+h+5)throw Error('边签遮地块 '+p.site.i+' > '+b.site.i);
      }
      return {i:p.site.i,x,y,note,misses};
    });
    fp.mx=mx;fp.my=my;f.mapToggle();
    return {z:m.z,tests};
  });
  assert(magnified.z>2&&magnified.tests.length===6&&magnified.tests.every(p=>!p.misses.length),JSON.stringify(magnified));
  return {directory,magnified};
}

function surveySheets(option){
  const {level,edges,offsets}=typeof option==='number'?{level:option}:option,corners={};
  const P=window.PP,I=P.isle,A=P.ATLAS,D=I.fpDebug;
  const f=I.fpState(),pages=[],issues=[],tally={pages:0,texts:0,labels:0,markers:0,hits:0};
  f.mx=f.my=null;
  const c=document.createElement('canvas'),g=c.getContext('2d');
  const write=g.fillText.bind(g);
  let row;
  g.fillText=(text,x,y,max)=>{
    text=String(text);const measure=g.measureText(text),natural=measure.width;
    const width=Math.min(natural,max??Infinity);
    const frac=natural>2?width/natural:1;
    if(text&&text.length>=2&&frac<row.squash){
      row.squash=+frac.toFixed(3);row.word=text;
    }
    const start=x-(g.textAlign==='right'?width:g.textAlign==='center'?width*.5:0);
    if(!Number.isFinite(x+y+width)||max<=0||/正在绘制|NaN|undefined|\[object Object\]|\uFFFD/.test(text))
      issues.push({tag:row.tag,title:'缺字',text});
    // 目录与页签必须可读。图内相对坐标的临时绘字（例如北针）不按屏边测。
    const t=g.getTransform();
    if(Math.abs(t.e)+Math.abs(t.f)<.01&&t.a===1&&t.d===1&&text.length>1){
      const top=y-measure.actualBoundingBoxAscent,bottom=y+measure.actualBoundingBoxDescent;
      if(start<-.54||start+width>c.width+.54||top<-.54||bottom>c.height+.54)
        issues.push({tag:row.tag,title:'文字超出窗口',text,start,width,top,bottom});
    }
    if(text.endsWith('…'))row.short.push(text);
    row.texts++;max==null?write(text,x,y):write(text,x,y,max);
  };
  // 画出的圆标连同外描边可能比点击区大。只量进入后第一页，避免把翻页或
  // 放大时图外的标记当成同一张图的视觉重叠。依据当前变换收集真实画出的圆。
  let sample=false;
  const circles=new Map(),key=(x,y)=>x.toFixed(2)+'/'+y.toFixed(2);
  if(edges){
    const arc=g.arc.bind(g);
    g.arc=function(x,y,r,start,end,turn=false){
      if(sample&&Math.abs(end-start)>6.27){
        const t=this.getTransform(),k=key(x*t.a+y*t.c+t.e,x*t.b+y*t.d+t.f),rad=r*Math.hypot(t.a,t.b);
        circles.set(k,Math.max(circles.get(k)||0,rad));
      }
      return arc(x,y,r,start,end,turn);
    };
  }
  const seeMarkers=(r,shown)=>{
    const here=!!I.dest()||level===1;
    const forms=[];
    for(const p of here?[...shown,{u:f.q.u,v:f.q.v,t:'我'}]:shown){
      const x=r.X(p.u),y=r.Y(p.v),rad=circles.get(key(x,y));
      if(x<r.x||x>r.x+r.w||y<r.y||y>r.y+r.h||!rad||rad>17)continue;
      if(!forms.some(q=>Math.hypot(x-q.x,y-q.y)<.05))forms.push({t:p.t,x,y,rad});
    }
    const covers=[],rim=[];
    for(const [i,p]of forms.entries())for(const q of forms.slice(i+1)){
      const d=Math.hypot(q.x-p.x,q.y-p.y),pair=p.t+'/'+q.t;
      if(d<Math.max(p.rad,q.rad)-.3)covers.push([pair,+d.toFixed(2),+p.rad.toFixed(2),+q.rad.toFixed(2)]);
      if(d<(p.rad+q.rad)*.86)rim.push(pair);
    }
    row.ink={n:forms.length,covers,rim};
    if(covers.length)issues.push({tag:row.tag,title:'圆标盖住相邻目标中心',covers});
    if(!here)return;
    const x=r.X(f.q.u),y=r.Y(f.q.v);
    const ink=g.getImageData(Math.floor(x)-12,Math.floor(y)-12,25,25).data;
    // 圆标没有被盖住，但仍应看得见朱色方向针。透明度、描边与地图色都用实际合成结果。
    let red=0;
    for(let j=0;j<ink.length;j+=4)if(ink[j]>135&&ink[j]>ink[j+1]+81&&ink[j]>ink[j+2]+84&&ink[j+3]>211)red++;
    row.ink.red=red;
    if(red<12)issues.push({tag:row.tag,title:'朝向针难辨',red});
  };
  // 按实际点选顺序试周围十六个方向。直接点文字先于最近地标，地图外不算命中。
  // 同名不同位置按坐标区分。记录每个圈的原目标、误选地点、空白和越界。
  const nearbyOffsets=(r,shown,labels,stops)=>{
    const radii=[1,2,3,4,5,6,7,8,9,10,11,12,12.99,13.01];
    const directions=Array.from({length:16},(_,j)=>[Math.cos(j*Math.PI/8),Math.sin(j*Math.PI/8)]);
    const probes=[];
    const positions=shown.map(p=>({p,x:r.X(p.u),y:r.Y(p.v)}));
    const primary=p=>!r.section||['gate','berth','tide'].includes(p.kind)||A.shelf(p)===r.section;
    const same=(p,q)=>q&&p.t===q.t&&Math.hypot(p.u-q.u,p.v-q.v)<.009;
    const distance=(x,y)=>Math.min(x-r.x,y-r.y,r.x+r.w-x,r.y+r.h-y);
    const sampleAt=(p,x,y,type)=>{
      const edge=distance(x,y);
      if(edge<0)return;
      const misses=[],next=positions.reduce((m,o)=>same(o.p,p)?m:Math.min(m,Math.hypot(o.x-x,o.y-y)),Infinity);
      const probesAt={name:p.t,type,edge:+edge.toFixed(2),next:+next.toFixed(2),ok:[],wrong:[],outside:[],misses};
      for(const d of radii){
        let yes=0,no=0,out=0;
        const dest=new Map();
        for(const [co,si]of directions){
          const u=x+d*co,v=y+d*si;
          if(distance(u,v)<0){out++;continue;}
          const q=A.labelAt(r,u,v)||A.nearest(r,stops,u,v);
          if(same(p,q))yes++;
          else if(q){no++;dest.set(q.t,(dest.get(q.t)||0)+1);}
        }
        probesAt.ok.push(yes);
        probesAt.wrong.push(no);
        probesAt.outside.push(out);
        if((d===3||d===5)&&yes<directions.length)misses.push([d,...dest]);
      }
      probes.push(probesAt);
    };
    for(const {p,x,y} of positions){
      const role=!primary(p)?'dot':p.animal?'animal':p.lamp!=null?'lamp':
        !I.dest()&&!p.kind&&!p.address&&!p.hollow?'room':'site';
      sampleAt(p,x,y,role);
    }
    for(const b of labels)sampleAt(b.p,b.x+b.w*.5,b.y+b.h*.5,'caption');
    for(const p of probes)if(p.type==='caption'&&(p.wrong[2]||p.wrong[4]))
      issues.push({tag:row.tag,title:'地名中心周围 3 或 5 像素走向别处',p});
    row.offsets={radii,count:directions.length,probes};
  };
  const render=(tag,keep)=>{
    sample=edges&&keep&&/^\d+x\d+$/.test(tag);
    circles.clear();
    row={tag,texts:0,labels:0,markers:0,buried:[],short:[],squash:1};
    const when=performance.now();
    D.mapRender(g,c.width,c.height);
    row.ms=+(performance.now()-when).toFixed(3);
    const m=D.mapState(),r=m.r,labels=m.overlay?[]:r.labels;
    // 港镇的商街、街坊和工坊会隐去漫游页的散步者与路灯，另一分册的门牌仍有可点击的小点。
    const quiet=r.section&&r.section!=='walk';
    const shown=m.overlay?[]:m.stops.filter(s=>!quiet||s.lamp==null&&!s.animal);
    const keys=[m.close,...m.controls,...m.tabs,...m.links.map(b=>[b.x,b.y,b.w,b.h])];
    const same=(p,q)=>p.t===q.t&&Math.hypot(p.u-q.u,p.v-q.v)<.009;
    const overlap=([x,y,w,h],[a,b,i,j])=>Math.min(x+w,a+i)-Math.max(x,a)>.25&&Math.min(y+h,b+j)-Math.max(y,b)>.25;
    for(const [j,b] of keys.entries()){
      if(b[0]<-.01||b[1]<-.01||b[0]+b[2]>c.width+.01||b[1]+b[3]>c.height+.01||b[2]<1||b[3]<1||keys.slice(j+1).some(k=>overlap(b,k)))issues.push({tag,title:'控件遮挡',b});
    }
    if(quiet&&!m.overlay)for(const p of m.stops){
      if(p.lamp==null&&!p.animal)continue;
      const X=r.X(p.u),Y=r.Y(p.v);
      if(X>=r.x&&X<=r.x+r.w&&Y>=r.y&&Y<=r.y+r.h&&A.nearest(r,m.stops,X,Y)===p)
        issues.push({tag,title:'隐去的标识抢到点击',t:p.t});
    }
    if(sample&&!m.overlay)seeMarkers(r,shown);
    if(offsets&&keep&&!m.overlay&&(/^\d+x\d+$/.test(tag)||tag.endsWith('shelf:walk-map')||tag.endsWith('shelf:walk')))
      nearbyOffsets(r,shown,labels,m.stops);
    row.center=[];row.hits=0;
    // 每个可见图标应能从自己的中心选中，未在当前分册展开的门点也包括在内。
    for(const p of shown){
      const x=r.X(p.u),y=r.Y(p.v);
      if(x<r.x||x>r.x+r.w||y<r.y||y>r.y+r.h)continue;
      row.hits++;
      const selected=A.labelAt(r,x,y)||A.nearest(r,m.stops,x,y);
      if(!selected||!same(p,selected))row.center.push([p.t,selected?.t??null,
        selected?Math.hypot(x-r.X(selected.u),y-r.Y(selected.v)).toFixed(3):null]);
    }
    for(const [i,l] of labels.entries()){
      const {x,y,w,h,p}=l;
      if(A.labelAt(r,x+w/2,y+h/2)!==p||labels.slice(i+1).some(t=>overlap([x,y,w,h],[t.x,t.y,t.w,t.h])))issues.push({tag,title:'地名遮挡',t:p.t});
      for(const s of shown){
        const X=r.X(s.u),Y=r.Y(s.v);
        if(same(p,s)||X<r.x||X>r.x+r.w||Y<r.y||Y>r.y+r.h)continue;
        if(x<X&&X<x+w&&y<Y&&Y<y+h)row.buried.push([p.t,s.t]);
      }
    }
    row.labels=labels.length;row.markers=shown.length;
    row.margin=labels.filter(l=>l.margin).map(l=>l.p.t);
    if(keep){
      tally.pages++;for(const k of ['texts','markers','hits','labels'])tally[k]+=row[k];pages.push(row);
      if(edges&&!m.overlay&&/^\d+x\d+$/.test(tag)&&c.width<=380)corners[tag]=c.toDataURL().split(',')[1];
    }
    return m;
  };
  const hit=b=>D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);
  D.mapToggle();
  if(!I.dest())D.mapState().lv=level;
  const sizes=[[1280,800],[790,530],[678,422],[610,390],[562,347],[380,510],[344,258],[304,225],[277,181]];
  if(edges)sizes.push([380,466],[344,214],[277,137]);
  for(const [w,h] of sizes){
    c.width=w;c.height=h;
    if(I.dest()==='metro')D.mapState().shelf='fair';
    Object.assign(D.mapState(),{page:0,z:1,open:false,cu:null,cv:null});
    const tag=w+'x'+h;
    let m=render(tag,true);
    const list=m.controls.find(b=>b[4]==='list');
    if(list){hit(list);m=render(tag+'-list',true);}
    for(const key of m.controls.filter(b=>b[4].startsWith('shelf:')).map(b=>b[4])){
      hit(m.controls.find(b=>b[4]===key));m=render(tag+key,true);
      if(m.overlay){
        hit(list);m=render(tag+key+'-map',true);
        hit(list);m=render(tag+key+'-restore',false);
      }
    }
    const total=m.pages||1;
    for(let pg=1;pg<total;pg++){
      const next=m.controls.find(b=>b[4]==='next');if(!next)break;
      hit(next);m=render(tag+'-'+pg,true);
    }
    if(list){hit(list);m=render(tag+'-fold',true);}
    hit(m.controls.find(b=>b[4]==='in'));render(tag+'-zoom',true);
  }
  D.mapToggle();
  return {pages,issues,tally,corners:edges?corners:undefined};
}

function writeReport(key,report,silent){
  report.buried=report.pages.filter(p=>p.buried.length).length;
  report.centers=report.pages.reduce((n,p)=>n+p.center.length,0);
  report.squash=report.pages.reduce((k,p)=>Math.min(k,p.squash),1);
  fs.writeFileSync(path.join(out,key+'-chart.json'),JSON.stringify(report,null,2));
  if(!inspect&&!silent){
    assert.equal(report.issues.length,0,JSON.stringify(report.issues.slice(0,4)));
    assert.equal(report.buried,0,'其他地点的地名盖住可点位置');
    assert.equal(report.centers,0,'图标中心指向别处 '+JSON.stringify(report.pages.find(p=>p.center.length)?.center));
    assert(report.squash>.998,'有文字被严重压扁 '+report.squash);
  }
  return {...report.tally,buried:report.buried,centers:report.centers,minWidth:report.squash,failures:report.issues.length,frames:report.frames};
}

// 纯图层覆盖时关闭自动刷新，目的地、缩放、折页与地名处理仍使用游戏的代码。
// 另跑一次单地点模式，记录真实鼠标、键盘和动态画面。
async function allSheets(page){
  const list=await page.evaluate(()=>{
    const P=window.PP,I=P.isle;
    P.season=()=>'summer';
    Object.assign(P.G.save.settings,{fpMouse:false,fpFull:true,fpKeysHide:true,fpDist:0,fpMap:true});
    P.setView('isle');I.sync();I.fpStart();
    return ['home1','home2','home3','home0',...P.DEST.LIST];
  });
  const tests=[];
  for(const key of list){
    const id=key.startsWith('home')?null:key,level=id?1:Number(key.slice(4));
    await page.evaluate(async({id,level})=>{
      const P=window.PP,I=P.isle,D=I.fpDebug;
      if(D.mapState())D.mapToggle();
      if((I.dest()||null)!==id)I.travel(id);
      const f=I.fpState();f.keys.clear();f.auto=f.mapGoal=null;f.mx=f.my=null;
      await document.fonts.ready;
      if(!await P.ATLAS.warm(id,level).ready)throw Error('底图没有载入 '+id+'/'+level);
    },{id,level});
    const {corners,...result}=await page.evaluate(surveySheets,{level,edges:opts.includes('--edges'),offsets:opts.includes('--offsets')});
    for(const [tag,buffer]of Object.entries(corners||{}))fs.writeFileSync(path.join(out,key+'-'+tag+'.png'),Buffer.from(buffer,'base64'));
    const info=writeReport(key,{name:key,...result},true);
    tests.push({name:key,...info});
  }
  const total={locations:list.length,unique:new Set(list).size};
  for(const k of ['pages','texts','labels','markers','hits','buried','centers','failures'])total[k]=tests.reduce((n,t)=>n+t[k],0);
  total.minWidth=Math.min(...tests.map(t=>t.minWidth));
  fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({total,tests},null,2));
  if(!inspect){
    assert.equal(total.unique,total.locations);
    assert.equal(total.buried+total.centers+total.failures,0,JSON.stringify(tests.filter(t=>t.buried+t.centers+t.failures)));
    assert(total.minWidth>.998,'全册存在横向挤压');
  }
  return total;
}
