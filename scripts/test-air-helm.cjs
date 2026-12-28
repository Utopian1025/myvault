// node scripts/test-air-helm.cjs <目录> [--gallery]
// 航向条与左右按键在同一 Canvas 坐标中测量。方向和按键由真实航行控制器处理。
// --gallery 只启动隔离的二维绘图页，载入正式字体，禁用 GPU 与 WebGL。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
require('node:os').setPriority(16);
const out=process.argv[2],gallery=process.argv.includes('--gallery');
if(!out)throw Error('请指定证据目录');
fs.mkdirSync(out,{recursive:true});
const src=key=>fs.readFileSync(path.join(__dirname,'../renderer/js',key+'.js'),'utf8');
const scripts=['airways','tideway','sailing','airChart','aeronaut'];
const none=()=>{};
const world=vm.createContext({window:{},console,Math,Float32Array,Uint8Array,Uint16Array,Uint32Array,performance});
require('./load-landscapes.cjs')(world);
for(const key of scripts)vm.runInContext(src(key),world,{filename:key+'.js'});
const P=world.window.PP,A=P.AIRWAYS,N=P.SAILING;
Object.assign(P,{G:{save:{settings:{}}},save:{soon:none},ui:{toast:none}});
A.warm=none;
const names=Object.fromEntries(A.all.map(s=>[s.key,A.name(s)]));
const trials={},report={widths:0,layouts:0,buttons:0,views:0,clicks:0,targeted:0,actions:{},fail:[],files:[]};
const sizes=[[182,132],[208,160],[228,184],[246,222],[254,320],[263,192],[294,240],
  [320,190],[323,203],[324,204],[390,260],[392,490],[480,270],[500,350],[510,560],
  [530,355],[530,390],[600,442],[640,360],[690,740],[708,858],[708,902],[900,492],
  [920,680],[1008,612],[1020,694],[1204,730],[1365,767],[1536,872],[1816,1080],[2560,1080]];
for(const n of [218,228,238,240,246,256,264,265,266,267,271,273,290,295,308,333,334,335,370,392,436,465,466,467,556,581,600,690,778,883,981,1200])sizes.push([n,n]);
for(let w=183;w<=1032;w+=17)for(const ratio of [.57,.676,.955,1.225])
  sizes.push([w,Math.round(Math.max(144,w*ratio))]);
function probe(key,f,w,h){
  const text=[],stack=[];
  const g={moveTo:none,lineTo:none,beginPath:none,closePath:none,roundRect:none,fill:none,stroke:none,
    translate:none,scale:none,rotate:none,arc:none,globalAlpha:1,
    save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop();},
    fillText(t,x,y,b){
      const align=this.textAlign,size=+this.font.match(/(\d+)px/)[1];
      const l=align==='left'?x:align==='right'?x-b:x-b/2;
      text.push({t,l,r:l+b,y,size});
    }};
  P.AIR_CHART.helm(g,{vw:w,vh:h},f,0);
  const areas=f.areas;report.layouts++;
  if(stack.length||g.globalAlpha!==1)throw Error('绘图状态未还原');
  function fail(problem,record){
    const id=key+':'+problem;
    if(!report.fail.some(v=>v.id===id)&&report.fail.length<40)report.fail.push({id,w,h,record,areas});
  }
  const close=(a,b)=>Math.abs(a-b)<.01;
  for(const [i,a] of areas.entries()){
    const [l,u,width,height,action]=a;report.buttons++;
    if(l<0||u<0||l+width>w||u+height>h||width<35||height<21)fail('按键尺寸',a);
    if(l<w*.74&&l+width>w*.26)fail('遮住中央',a);
    if(h>w*.825&&u+height>h*.72&&Math.min(l+width,w-l)>(w-.963*h)*.5)fail('竖屏仪表',a);
    for(const b of areas.slice(0,i)){
      if(b[0]<l+width&&b[1]<u+height&&l<b[0]+b[2]&&u<b[1]+b[3])fail('点击重叠',a);
    }
    if(!['KeyV','KeyO','land','Home','KeyE'].includes(action))fail('多出按键',a);
    if(!text.some(t=>t.l>=l&&t.r<=l+width&&t.y>=u&&t.y<u+height))fail('没有文字',a);
    if(i<2)continue;
    if(action==='land'&&A.nearest(f.x,f.y,true).distance>=40)fail('选择错误的泊位',a);
  }
  for(const t of text){
    if(t.l<0||t.r>w||t.y<t.size*.4||t.y>h-t.size*.4||t.r<=t.l)fail('文字越界',t);
    if(t.y>48&&t.l<w*.73&&t.r>w*.27)fail('文字挡仪表或机身',t);
  }
  const saved=trials[w+'×'+h]||=areas.slice(0,2);
  if(!saved.every((a,i)=>a.every((x,j)=>typeof x==='string'?x===areas[i][j]:close(x,areas[i][j]))))fail('左侧按键变位',areas);
  if(f.airtime>11&&text.some(t=>/前进|减速|加速|上升|接管$/.test(t.t)&&t.t!=='接管'&&!f.pointer&&!f.warning))
    fail('提示未收起',text);
  if(!f.warning&&f.phase==='fly'&&f.airtime>=12&&!f.pointer&&text.filter(t=>t.y>48).length>7)
    fail('标题下有无关内容',text);
  if(f.warning&&!text.some(t=>f.warning.includes(t.t)))fail('警告被隐藏',text);
  return areas;
}
function sail(k='coffee',source='beach',far=false){
  const f=N.start(A.get(source),A.get(k),'manual');
  Object.assign(f,{phase:'fly',airtime:2.4,t:4.29,view:'cabin',z:61.63,speed:19.72});
  if(far){f.x=640;f.y=-85;}
  return f;
}
for(const [w,h] of sizes){
  report.widths++;
  const f=sail();
  for(const phase of ['board','rise','fly','land','leave']){
    f.phase=phase;f.warning='';f.airtime=3;
    probe(phase,f,w,h);
  }
  f.phase='fly';
  const near=probe('近港',f,w,h);
  assert(near.some(v=>v[4]==='land'));
  for(const q of near){
    f.pointer=[q[0]+q[2]/2,q[1]+q[3]/2];probe('悬停',f,w,h);
  }
  f.pointer=null;f.airtime=18;probe('不动',f,w,h);
  for(const s of ['桥面下方 · 先驶离栈桥','贴近海面 · 向上飞','靠近泊位，等引航灯亮起','上升气流已到尽头']){
    f.warning=s;probe('警告',f,w,h);
  }
  const fp={keys:new Set(),voyage:sail('coffee','beach',true)};
  const control=P.AERONAUT.create({fp:()=>fp,tools:none,leaveTools:none,id:()=>fp.voyage.source});
  const fire=k=>{
    const r=probe(k,fp.voyage,w,h),q=r.find(a=>a[4]===k);
    assert(q,k+' 热区缺失');
    control.click(q[0]+q[2]*.5,q[1]+q[3]*.5);
    report.clicks++;report.actions[k]=(report.actions[k]||0)+1;
  };
  let saved;
  for(const next of ['high','chase','cabin']){
    fire('KeyV');assert.equal(fp.voyage.view,next);
    const p=JSON.stringify(fp.voyage.areas);
    if(saved)assert.equal(saved,p);saved=p;report.views++;
  }
  fire('KeyO');assert(control.open());control.press('Escape',false);assert(!control.open());
  fire('KeyE');assert(fp.voyage.auto&&fp.voyage.target==='coffee');
  fire('KeyE');assert(!fp.voyage.auto);
  fp.voyage=sail();fire('land');assert(fp.voyage.auto&&fp.voyage.target==='beach');
  fire('Home');assert(fp.voyage.auto&&fp.voyage.target==='home');
  if(w%3)continue;
  for(const s of A.all){
    const q=sail(s.key,s.key);q.speed=36.18;q.z=s.port[2]+60;
    q.target=s.key;q.airtime=17;
    probe('上空',q,w,h);report.targeted++;
    q.x=643;q.y=0;q.view='high';q.auto=true;q.airtime=3.1;
    probe('远距',q,w,h);report.targeted++;
  }
}

async function proof(){
  const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    args:['--disable-gpu','--disable-webgl','--disable-background-networking']});
  try{
    const page=await browser.newPage({viewport:{width:1140,height:780}});
    await page.route('**/*',request=>request.abort());
    const fonts=['brush','ledger'].map(face=>fs.readFileSync(path.join(__dirname,'../renderer/art/fonts',face+'.woff2'),'base64'));
    await page.evaluate(async({fonts,names})=>{
      await Promise.all(fonts.map(async(base,i)=>{
        const face=new FontFace('Desktopia '+(i?'Ledger':'Brush'),'url(data:font/woff2;base64,'+base+')');
        document.fonts.add(await face.load());
      }));
      await document.fonts.ready;
      window.PP={DEST:{N:k=>names[k]||k}};
    },{fonts,names});
    for(const key of scripts)await page.addScriptTag({content:src(key)});
    const configs=[['wide',1020,694],['tall',708,858],['medium',610,402],['small',372,252],
      ['square',384,384],['box',240,240],['step',266,266],['frame',584,584],['desk',246,195],['tiny',204,158],['strip',710,206]];
    for(const [tag,w,h] of configs)for(const key of ['first','guide','hover','brake','alert','sail']){
      const result=await page.evaluate(({w,h,key})=>{
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
        const g=canvas.getContext('2d'),P=window.PP,A=P.AIRWAYS,N=P.SAILING;
        const f=Object.assign(N.start(A.get('sea'),A.get('coffee'),'manual'),
          {phase:'fly',view:'cabin',z:68,t:17.6,airtime:2.3,speed:21.4,yaw:.621});
        if(key==='sail'||key==='hover')f.airtime=35;
        if(key==='guide')Object.assign(f,{auto:true,x:641,y:-85,mode:'course'});
        if(key==='brake')Object.assign(f,{auto:false,x:638,y:-86,airtime:11.7,warning:'前方净空不足 · 正在爬升'});
        if(key==='alert')f.warning='桥面下方 · 先驶离栈桥';
        if(key==='hover'){
          g.save();g.globalAlpha=0;
          P.AIR_CHART.helm(g,{vw:w,vh:h},f,0);
          g.restore();
          const [x,y,a,b]=f.areas.find(v=>v[4]==='land');
          f.pointer=[x+a/2,y+b/2];
        }
        const bg=g.createLinearGradient(0,0,0,h);
        const night=key==='alert'||key==='sail';
        for(const [a,b] of [[0,night?'#122039':'#c2d8e8'],[.44,night?'#39506b':'#ebebd2'],
          [.45,night?'#223a55':'#79a3af'],[1,night?'#10293b':'#236083']])bg.addColorStop(a,b);
        g.fillStyle=bg;g.fillRect(0,0,w,h);
        // 红褐色矩形只用作预留区，不替代实景画面。25.4%..74.6% 的侧边按键间距不随模式改变。
        g.fillStyle='#7d4c313b';g.fillRect(w*.254,h*.4,w*.492,h*.6);
        const text=[],fn=g.fillText.bind(g);
        g.fillText=(t,x,y,b)=>{
          const m=g.measureText(t),width=Math.min(m.width,b),size=+g.font.match(/(\d+)px/)[1];
          const l=x-(g.textAlign==='left'?0:g.textAlign==='right'?width:width/2);
          text.push({t,x:l,r:l+width,y,size,ratio:b/m.width});
          fn(t,x,y,b);
        };
        P.AIR_CHART.helm(g,{vw:w,vh:h},f,0);
        return {text,png:canvas.toDataURL().split(',')[1]};
      },{w,h,key});
      const name=tag+'-'+key;fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(result.png,'base64'));
      const row={name,ratio:1,squashed:'',overlap:[]};
      for(const [i,a] of result.text.entries()){
        if(a.ratio<row.ratio){row.ratio=a.ratio;row.squashed=a.t;}
        for(const b of result.text.slice(0,i)){
          if(Math.abs(a.y-b.y)<.88*Math.min(a.size,b.size)&&a.r>b.x+.01&&a.x<b.r-.01)row.overlap.push([a.t,b.t]);
        }
      }
      if(row.overlap.length||row.ratio<.701)report.fail.push(row);
      report.files.push(row);
    }
  }finally{await browser.close();}
}
(async()=>{
  if(gallery)await proof();
  fs.writeFileSync(path.join(out,'helm.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({...report,files:report.files.length,fail:report.fail.slice(0,5)}));
  assert.equal(report.fail.length,0,'按键或字形范围未通过，参见 helm.json');
})().catch(e=>{console.error(e);process.exitCode=1;});
