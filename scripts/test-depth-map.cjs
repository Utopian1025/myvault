// node scripts/test-depth-map.cjs 证据目录 [--solid --levels=hearth] [--draw] [--arrival | --buttons] [--letters] [--dye]
// 测距与地标直接来自游戏，按实际足迹开启地图；不会把整层设成已探索。--draw 使用 @napi-rs/canvas。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
global.window={PP:{}};
for(const f of ['depthLand','depthMap'])require('../renderer/js/'+f+'.js');
const P=window.PP,B=P.DEPTH_MAP,D=P.DEPTH_LAND;
const out=process.argv[2],draw=process.argv.includes('--draw');
if(out)fs.mkdirSync(out,{recursive:true});
const report={maps:[],shots:[],issues:[],clicks:0};let canvas;
const check=(ok,name,info)=>{if(!ok)report.issues.push({name,info});};
const distance=(a,b)=>Math.hypot(b.u-a.u,b.v-a.v,(b.z-a.z)/D.K);
const save=()=>{if(out)fs.writeFileSync(path.join(out,'depth-map.json'),JSON.stringify(report,null,2));};
const point=(L,u,v)=>({u,v,z:L.ground(u,v)});
function walk(L,A,a,b,step=.638){
  const n=Math.ceil(distance(a,b)/step);
  for(let j=1;j<=n;j++){
    const u=a.u+(b.u-a.u)*j/n,v=a.v+(b.v-a.v)*j/n;
    const z=L.ground(u,v);assert(Number.isFinite(z));
    A.observe(L,{u,v,z});
  }
  return b;
}
function route(L,A,a,b,stats,name){
  const t=performance.now(),pts=A.path(L,a,b);
  stats.planMs.push(performance.now()-t);
  if(!pts?.length){check(false,'已走完却没有回程',[name,L.id,a,b]);return;}
  let q=a,run=0;
  for(const p of pts){
    const d=distance(q,p),n=Math.ceil(d/.182);
    for(let j=1;j<=n;j++){
      const u=q.u+(p.u-q.u)*j/n,v=q.v+(p.v-q.v)*j/n;
      const z=L.ground(u,v);
      if(z==null||L.edge(u,v)<.39||L.roof(u,v)-z<7.8)check(false,'跨越断崖',[name,L.id,u,v,z]);
    }
    run+=d;q=p;
  }
  stats.paths++;stats.probes+=pts.length;
  const r=Math.hypot(q.u-b.u,q.v-b.v);
  check(b.kind==='work'?r>=1.75&&r<=2.41:distance(q,b)<.003,'没有走到可用位置',[L.id,q,b]);
  return run;
}
function corners(){
  // 只在测试夹具里取纯函数，不把调试接口暴露给页面。
  const src=fs.readFileSync(path.resolve(__dirname,'../renderer/js/depthMap.js'),'utf8');
  const frame={PP:{}};
  new Function('window',src.replace('P.DEPTH_MAP={create,','P.DEPTH_MAP={markedSpan,create,'))(frame);
  const {markedSpan}=frame.PP.DEPTH_MAP;
  const L={xmin:-3,ymin:6,nx:11,ny:9,step:1.2,raw:{rim:new Float32Array(99)}};
  const cells=new Uint8Array(99).fill(3),s={L,cells},out=report.corner={segments:0,rejected:0};
  const loc=(x,y)=>({u:L.xmin+x*L.step,v:L.ymin+y*L.step});
  let seed=263151;
  const roll=()=>(seed=(seed*48271)%2147483647)/2147483647;
  const audit=(a,b,c,d,i,j)=>{
    // 独立求线段裁到单个未知格内后的实际长度。擦角与穿过对角线只差极小的一步。
    const x=(i-.5-a)/(c-a),X=(i+.5-a)/(c-a),y=(j-.5-b)/(d-b),Y=(j+.5-b)/(d-b);
    const lo=Math.max(0,Math.min(x,X),Math.min(y,Y)),hi=Math.min(1,Math.max(x,X),Math.max(y,Y));
    const ok=hi-lo<=1e-8;
    cells[i+j*L.nx]=1;
    const u=loc(a,b),v=loc(c,d);
    const forward=markedSpan(s,u,v),back=markedSpan(s,v,u);
    cells[i+j*L.nx]=3;
    assert(forward===ok&&back===ok,JSON.stringify({a,b,c,d,i,j,forward,back,ok}));
    out.segments++;if(!ok)out.rejected++;
  };
  for(const e of [0,-.00001,.00001]){
    audit(0,0,6,6+e,3,2);audit(0,0,6,6+e,2,3);
  }
  for(let n=0;n<4096;n++){
    const a=n%9?roll()*10:n%8,b=n%5?roll()*8:n%7;
    const c=n%4?roll()*10:n%8,d=n%3?roll()*8:n%5;
    audit(a,b,c,d,n%11,Math.floor(n/11)%9);
  }
}
// 模拟边走边开小图，再以同一格的旧档直接打开大图。图面本身和染料取值都要一致。
function dye(L){
  const src=fs.readFileSync(path.resolve(__dirname,'../renderer/js/depthMap.js'),'utf8');
  const frame={PP:{...P}};
  new Function('window',src.replace('P.DEPTH_MAP={create,','P.DEPTH_MAP={record,readMap,drawing,banks,factor,create,'))(frame);
  const {record,readMap,drawing,banks,factor}=frame.PP.DEPTH_MAP;
  const book={},s=readMap(L,book),r=(report.dye||={})[L.id]={wet:0,maxDelta:0,sight:0,steps:0};
  const {nx,ny,step,xmin,ymin}=L;
  banks(L,null,(x,y,u,v,_,id)=>{
    for(const t of [0,.5,1]){
      const a=xmin+step*(x+t*(u-x)),b=ymin+step*(y+t*(v-y));
      const z=L.ground(a,b);
      if(z!=null){
        r.maxDelta=Math.max(r.maxDelta,Math.abs(z-L.sheets[id-1].z));
        r.wet++;
      }
    }
  });
  check(r.maxDelta<.00001,'纸岸线脱离真实水位',{id:L.id,...r});
  const costs=[];
  const go=(x,y)=>{
    const q=point(L,x,y);
    if(!record(s,q))return;
    const t=performance.now();
    drawing(s);
    const time=performance.now()-t;
    if(!r.steps++)r.first=time;else costs.push(time);
  };
  go(L.pins[0].u,L.pins[0].v);
  for(let i=1;i<L.main.length;i++){
    const [x,y]=L.main[i-1],[u,v]=L.main[i];
    const parts=Math.ceil(Math.hypot(x-u,y-v)/1.354);
    for(let j=1;j<=parts;j++)go(x+(u-x)*j/parts,y+(v-y)*j/parts);
  }
  const pack=new Set();
  banks(L,s,(x,y,u,v,a,id)=>{r.sight++;pack.add(id);});
  r.water=[...pack];r.median=costs.sort((a,b)=>a-b)[costs.length>>1];r.p95=costs[Math.floor(costs.length*.95)];
  const old=readMap(L,JSON.parse(JSON.stringify(book)));drawing(old);
  const equal=(a,b)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength));
  check(equal(s.cells,old.cells),'复读改变脚下格',L.id);
  check(equal(s.map.pool,old.map.pool),'墨色依赖揭开顺序',L.id);
  check(equal(s.map.copy.data,old.map.copy.data),'读档重画与分步洇染不同',L.id);
  let wrong=0,faint=0,marked=0;const width=nx*factor,d=Math.floor(1.477*factor);
  for(let j=0;j<ny*factor;j++)for(let i=0;i<width;i++){
    const w=(j*width+i)*4+3,val=s.map.copy.data[w];
    if(!val)continue;
    if(val>s.map.raw[w])wrong++;
    if(val<s.map.raw[w])faint++;
    marked++;let inRange=false;
    for(let b=Math.max(0,Math.ceil((j-d)/factor));!inRange&&b<=Math.min(ny-1,(j+d)/factor);b++)
      for(let a=Math.max(0,Math.ceil((i-d)/factor));a<=Math.min(nx-1,(i+d)/factor);a++)
        if(s.cells[b*nx+a]&&Math.hypot(a*factor-i,b*factor-j)<=factor*1.317*Math.sqrt(1.18)){inRange=true;break;}
    if(!inRange)wrong++;
  }
  Object.assign(r,{marked,faint,wrong,bytes:s.map.pool.byteLength+s.map.marks.byteLength});
  check(!wrong&&faint>0&&faint<marked&&r.steps>0,'洇染越出足迹或整张图变淡',r);
}
async function paper(){
  corners();
  if(draw){
    canvas=require('@napi-rs/canvas');
    global.Path2D=canvas.Path2D;global.Image=canvas.Image;
    global.document={createElement:()=>canvas.createCanvas(1,1),documentElement:{style:{setProperty(){}}}};
    for(const name of ['Brush','Ledger'])assert(canvas.GlobalFonts.registerFromPath(
      path.resolve(__dirname,'../renderer/art/fonts/'+name.toLowerCase()+'.woff2'),'Desktopia '+name));
    const style=fs.readFileSync(path.resolve(__dirname,'../renderer/storybook.css'),'utf8');
    const token=name=>style.match(new RegExp(name+'\\s*:\\s*([^;}]+)'))?.[1].trim()||'';
    const read=name=>token(name).replace(/var\((--[\w-]+)\)/g,(_,id)=>token(id));
    report.fonts=['--story-title','--story-text'].map(read);
    assert(report.fonts.every(Boolean),'正文或标题字库引用缺失');
    global.getComputedStyle=()=>({getPropertyValue:read});
  }
}
async function start(){
  await paper();
  const book={};
  function render(L,A,q,id,sizes){
    if(!draw)return;
    for(const [w,h,open=true] of sizes){
      const c=canvas.createCanvas(w,h),g=c.getContext('2d'),text=[];
      const textProbe=process.argv.includes('--letters')&&open?[]:null;
      const fill=g.fillText.bind(g);let measuring=!!textProbe;
      g.fillText=(s,...args)=>{
        text.push(String(s));
        if(measuring&&s&&/^#[a-f\d]{6}$/i.test(g.fillStyle)){
          // 字落下前从真实纸张取样。背景和字体独立量，避免抗锯齿边缘把墨色算成底色。
          const [x,y,max]=args,advance=g.measureText(s).width,length=Math.min(max||advance,advance);
          const left=g.textAlign==='center'?x-length/2:g.textAlign==='right'?x-length:x;
          const a=Math.max(0,Math.floor(left)),b=Math.min(w,Math.ceil(left+length));
          const top=Math.max(0,Math.min(h-3,Math.round(y)-1));
          if(b>a&&y>=0&&y<=h){
            const bg=g.getImageData(a,top,b-a,3).data;
            const intensity=(r,g,b)=>{
              const c=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
              return .05+.2126*c(r)+.7152*c(g)+.0722*c(b);
            };
            const fg=intensity(...g.fillStyle.slice(1).match(/../g).map(s=>parseInt(s,16)));
            const readings=[];
            for(let j=0;j<bg.length;j+=4){
              const v=intensity(bg[j],bg[j+1],bg[j+2]);
              readings.push(Math.max(fg/v,v/fg));
            }
            readings.sort((a,b)=>a-b);
            const span=length/Math.max(1,advance);
            textProbe.push({text:s,x:left,y,end:left+length,ink:g.fillStyle,
              compression:+span.toFixed(3),contrast:+readings[Math.floor(readings.length*.5)].toFixed(2),
              dim:+readings[Math.floor(readings.length*.05)].toFixed(2)});
          }
        }
        fill(s,...args);
      };
      g.fillStyle='#465453';g.fillRect(0,0,w,h);
      const opts={L,q,yaw:1.803,open},measure=performance.now();
      const panel=A.paint(g,0,0,w,h,opts);
      const ms=performance.now()-measure;measuring=false;
      const hidden=L.pins.filter(p=>!A.seen(L,p)&&text.some(s=>s.includes(p.name)));
      check(!hidden.length,'漏出未到过的地名',{id,hidden});
      const file=L.id+'-'+id+'-'+w+(open?'':'-mini')+'.png';
      if(out)fs.writeFileSync(path.join(out,file),c.toBuffer('image/png'));
      report.shots.push({file,text,ms,letters:textProbe||undefined});
      const info={id,L:L.id,w,h},target=b=>[b.x+b.w*.5,b.y+b.h*.5];
      const click=(b,kind)=>{
        const at=target(b),res=A.click(...at);
        report.clicks++;
        check(res?.kind===kind,'按钮未按预期响应',{...info,b,at,kind,result:res?.kind});
        if(kind==='go')check(res?.pin?.id===b.pin?.id&&res.pts.length>0,'点错地标',{...info,b,res:res?.pin});
      };
      if(!open){
        if(panel?.box){
          const [x,y,w,h]=panel.box;click({x,y,w,h},'open');
        }
        check(!A.paint(g,0,0,w,h,{...opts,hideMini:true})&&!A.click(36,36),'小图仍在响应',info);
        continue;
      }
      check(!!panel,'地图没有适配',info);
      if(!panel)continue;
      const known=L.pins.filter(p=>A.seen(L,p)),saw=new Set();
      const tags=panel.links.filter(b=>b.role==='label');
      for(const hit of panel.links.filter(t=>t.role!=='point'))check(hit.x>=-.1&&hit.y>=-.1&&hit.x+hit.w<=w+.1&&hit.y+hit.h<=h+.1,'地图命中越界',{...info,hit});
      for(const label of tags){
        const overlap=(a,b)=>a.x+a.w>b.x&&b.x+b.w>a.x&&a.y+a.h>b.y&&b.y+b.h>a.y;
        check(!panel.links.some(b=>b!==label&&overlap(label,b)),'字迹压在按钮上',{...info,pin:label.pin.name});
        click(label,'go');
      }
      if(tags.length){
        const b=tags[(L.index+w)%tags.length];
        const hovered=A.paint(g,0,0,w,h,{...opts,mouse:target(b)});
        check(hovered.selected===b.pin&&hovered.preview?.length>0,'字迹悬浮没有指向正确地标',{...info,pin:b.pin.name});
        click(b,'go');
      }
      let v=panel;
      check(!v.drawer&&!v.links.some(b=>b.role==='entry'),'地点提前挤到地图上',info);
      const actions=(v,kind)=>v.links.filter(b=>b.kind===kind);
      for(const b of actions(v,'close'))click(b,'close');
      for(const b of v.links.filter(b=>b.role==='point')){
        check(known.includes(b.pin),'地图漏了地标',{...info,pin:b.pin});
        click(b,'go');
      }
      if(known.length>1){
        click(actions(v,'places')[0],'stay');
        check(A.key('Escape')?.kind==='stay','清单开合时 Esc 穿到行走',info);
        v=A.paint(g,0,0,w,h,opts);
        check(!v.drawer,'立即退出后仍有清单',info);
        click(actions(v,'places')[0],'stay');
        v=A.paint(g,0,0,w,h,opts);
        check(v.drawer,'叫不出地点',info);
        for(const h1 of v.links.filter(t=>t.role==='entry')){
          const overlap=b=>b.x+b.w>h1.x&&h1.x+h1.w>b.x&&b.y+b.h>h1.y&&h1.y+h1.h>b.y;
          check(!v.links.some(b=>b!==h1&&overlap(b)),'地点清单盖住按钮',{...info,h1});
        }
        if(w<629)check(!v.links.some(x=>x.role==='point'||x.role==='label'),'清单背后的图仍能点击',info);
        if(out)fs.writeFileSync(path.join(out,file.replace('.png','-list.png')),c.toBuffer('image/png'));
      }else{
        check(!actions(v,'places').length,'只有一处仍放空清单',info);
        for(const b of v.links.filter(b=>b.role==='point'))saw.add(b.pin.id);
      }
      for(let j=0;j<(v.drawer?v.pages:0);j++){
        for(const b of v.links.filter(b=>b.role==='entry')){
          saw.add(b.pin.id);
          click(b,'go');
        }
        if(v.pages>1){
          click(actions(v,'next')[0],'stay');
          v=A.paint(g,0,0,w,h,opts);
        }
      }
      check(known.every(b=>saw.has(b.id))&&known.length===saw.size,'有已知地标无法在清单中选取',info);
      if(known.length>1){
        const b=v.links.find(h=>h.role==='entry');
        const hovered=A.paint(g,0,0,w,h,{...opts,mouse:target(b)});
        check(hovered.selected===b.pin&&hovered.preview?.length>0,'预览未响应',info);
      }
      if(known.length&&w>300){
        const shifted=A.paint(g,19,8,w-37,h-18,opts);
        click(actions(shifted,'close')[0],'close');
        click(shifted.links.find(h=>h.role===(shifted.drawer?'entry':'point')),'go');
      }
      if(known.length>1){
        A.paint(g,0,0,w,h,opts);
        check(A.key('Escape')?.kind==='stay','Esc 无法先收起地点',info);
        v=A.paint(g,0,0,w,h,opts);
        check(!v.drawer&&A.key('Escape')===null,'Esc 二次按仍被地点截住',info);
        check(!A.key('ArrowRight')&&!A.wheel(1),'关闭后的方向输入仍被记为选中',info);
        v=A.paint(g,0,0,w,h,opts);
        for(const [cmd,num] of [['ArrowRight',0],['ArrowUp',known.length-1],['ArrowDown',0],['wheel',1],['back',0],['ArrowLeft',known.length-1],['ArrowRight',0]]){
          const res=cmd==='wheel'?A.wheel(81):cmd==='back'?A.wheel(-1):A.key(cmd);
          const f=A.paint(g,0,0,w,h,opts);
          check(res?.kind==='stay'&&f.selected===known[num]&&f.preview?.length>0,'键盘或滚轮选错去处',{...info,cmd,num,pin:f.selected?.id});
          if(out&&cmd==='ArrowUp')fs.writeFileSync(path.join(out,file.replace('.png','-focus.png')),c.toBuffer('image/png'));
        }
        check(A.key('Enter',true)?.kind==='stay'&&A.key('Enter')?.pin===known[0],'错误接受重复按键或找不到真实路线',info);
        A.blur();
        const reopened=A.paint(g,0,0,w,h,opts);
        check(!reopened.selected&&!reopened.drawer,'合图后仍停留于上次选择',info);
        A.paint(g,0,0,w,h,{...opts,open:false,hideMini:true});
        check(!A.key('ArrowDown')&&!A.wheel(-1),'合图后仍响应按键',info);
      }
    }
  }
  const wide=[[1092,694],[528,392],[326,298],[244,194],[182,141],[171,116],[274,493],[1326,423],[840,592,false],[325,268,false]];
  const chosen=process.argv.find(a=>a.startsWith('--levels='))?.slice(9).split(/[,\s]+/);
  for(const key of chosen||D.order.map(i=>D.defs[i].id)){
    const L=D.level(key),st={id:key,paths:0,probes:0,moves:0,planMs:[]};
    if(draw&&process.argv.includes('--dye'))dye(L);
    const A=B.create({book,onChange:()=>st.moves++});
    const [start]=L.pins,end=L.pins.find(p=>Math.hypot(p.u-L.end.u,p.v-L.end.v)<.1);
    assert(end,'出口缺少可回访地标');
    const pos=p=>point(L,...p);
    let q={...start};
    A.observe(L,q);assert(A.seen(L,start));
    check(!A.path(L,q,end)&&!A.seen(L,end),'初次打开已能直达尽头',key);
    const once=st.moves;
    for(let j=0;j<5;j++)A.observe(L,q);
    check(once===st.moves,'原地写入旅痕',key);
    const old={...book,[key]:{...book[key],version:0,pins:99999}};
    check(!B.create({book:old}).seen(L,start),'读入未知旧格式',key);
    const invalid=JSON.parse(JSON.stringify(book));
    invalid[key].tiles.x='wonky';
    check(!B.create({book:invalid}).seen(L,start),'接收坏图块',key);
    const ghost=JSON.parse(JSON.stringify(book));ghost[key].tiles={};
    check(!B.create({book:ghost}).seen(L,start),'孤立地标覆盖了足迹',key);
    const reverse=B.create({book:{}});reverse.observe(L,end);
    check(!reverse.seen(L,start)&&reverse.seen(L,end),'逆行误揭示起点',key);
    render(L,A,q,'arrival',key==='canopy'?wide:[[954,634]]);
    if(process.argv.includes('--arrival')){
      // 单看一地点刚进层的印记和页脚，避免为每层草图跑动全路。完整往返另用 --solid。
      const p=L.pins.find(a=>a.kind==='view'&&a.i>0);
      if(p){
        const book={},B0=B.create({book});B0.observe(L,p);
        render(L,B0,p,'foot',key==='hearth'?wide:[[954,634]]);
      }
      continue;
    }
    const pinch=B.create({book:{}});pinch.observe(L,start);pinch.observe(L,end);
    check(!pinch.path(L,end,start),'跳过整层仍能抄近路',key);
    for(const [j,row] of L.main.entries()){
      q=walk(L,A,q,pos(row));
      if(j===Math.round(L.main.length*.51)){
        check(!A.seen(L,end),'中途泄露终点',key);
        route(L,A,q,start,st,'半途回头');
        render(L,A,q,'trail',key==='canopy'?wide:[[954,634]]);
      }
    }
    st.run=route(L,A,q,start,st,'主路回程');
    check(st.run>L.walk*.66,'借用未知岔路',{key,run:st.run,main:L.walk});
    const restored=B.create({book:JSON.parse(JSON.stringify(book))});
    route(L,restored,start,end,st,'存档重进');
    // 踩过每条支线。起点已随主路经过，测试只给定每次转入支线的入口。
    for(const branch of L.paths.slice(1)){
      q=pos(branch[0]);A.observe(L,q);
      for(const row of branch.slice(1))q=walk(L,A,q,pos(row));
      route(L,A,q,start,st,'支路尽头折返');
    }
    for(const pin of L.pins){
      const closest=L.points.map(pos).sort((a,b)=>distance(a,pin)-distance(b,pin))[0];
      walk(L,A,closest,pin);
      check(A.seen(L,pin),'走过地标未出现',pin);
      route(L,A,pin,start,st,'地标折返');
      route(L,A,start,pin,st,'入口到地标');
    }
    const reject=B.create({book:JSON.parse(JSON.stringify(book)),canStep:()=>false});
    check(!reject.path(L,start,end),'路径未交给实际碰撞复核',key);
    for(const pin of L.pins.filter(p=>p.kind==='work')){
      const obstruction={u:pin.u,v:pin.v,z:pin.z-.86,r:1.143,h:5.11};
      L.solids.push(obstruction);
      const nearby=point(L,pin.u-2.20,pin.v),origin={};
      const approach=B.create({book:origin});
      approach.observe(L,nearby);
      const resumed=B.create({book:JSON.parse(JSON.stringify(origin))});
      check(resumed.seen(L,pin),'不能发现实体工位',pin);
      const tip=resumed.path(L,nearby,pin)?.at(-1);
      const gap=tip?Math.hypot(tip.u-pin.u,tip.v-pin.v):0;
      check(gap>=1.75&&gap<=2.41&&tip.u<pin.u,'工位没有在走过的一侧停步',{pin,gap});
      L.solids.pop();
    }
    render(L,A,L.pins[2],'explored',key==='canopy'||key==='grotto'?wide:[[954,634],[311,281]]);
    st.max=Math.max(...st.planMs);
    st.median=st.planMs.sort((a,b)=>a-b)[st.planMs.length>>1];
    st.bytes=Buffer.byteLength(JSON.stringify(book[key]));
    report.maps.push(st);save();
    console.log(key,st.moves,st.paths,st.bytes,st.median,st.max,'failures',report.issues.length);
  }
  save();
  assert.equal(report.issues.length,0,JSON.stringify(report.issues.slice(0,2)));
}
Promise.resolve().then(()=>process.argv.includes('--buttons')?commands():process.argv.includes('--solid')?solidChecks():start()).catch(error=>{save();console.error(error);process.exitCode=1;});
// 用正式网格、实体、洞口和 DEPTH_WALK.canStep 再走一遍。脚下接触表面的高度跟岸边可略有不同。
// 旧 .561 宽度的方格搜索只留作对照。所有建图证据都来自正式灯路，回程从重开的真实足迹规划。
async function solidChecks(){
  await paper();
  const {P,ctx,load}=require('./depth-pose-fixture.cjs')();
  if(draw){
    Object.assign(ctx,{Path2D:global.Path2D,Image:global.Image,document:global.document});
    ctx.getComputedStyle=global.getComputedStyle;
  }
  for(const key of ['depthMap','depthLinks','depthWalk','depthAir','depthCache'])load(key);
  const w=1008,h=630,sheet=draw?canvas.createCanvas(w,h):null;
  let strokePts=[],under=null,routeInk=0;
  if(sheet){
    // 点击能返回一条路径，不能保证纸上画出了同一条。保留实际画布，旁听笔触。
    const g=sheet.getContext('2d');
    for(const field of ['beginPath','moveTo','lineTo','stroke']){
      const paint=g[field].bind(g);
      g[field]=(...args)=>{
        if(field==='beginPath')strokePts=[];
        if(field==='lineTo'||field==='moveTo')strokePts.push(args);
        if(field==='stroke'){
          const shade=String(g.strokeStyle).toLowerCase();
          // 线下有宽一圈云白。地标与选中的地点同样朱色，后画的圆点不能抹掉路径检查。
          if(under?.length>1&&shade==='#aa4837'&&strokePts.length===under.length&&
            strokePts.every(([x,y],i)=>x===under[i][0]&&y===under[i][1]))routeInk=strokePts.length-1;
          under=g.lineWidth>4&&shade.startsWith('#fbf8ef')?strokePts:null;
        }
        return paint(...args);
      };
    }
    report.drawn=[];
  }
  function confirmRoute(L,A,q,fromPin,pin,walk){
    // 重开山行图。先从图标取目标，再悬停、单击，避免纸上的路线可见却无法跟随。
    const g=sheet.getContext('2d'),opts={L,q,yaw:1.87,open:true};
    const name=[L.id,fromPin.i,pin.i].join('-'),fill=()=>{
      g.fillStyle='#4b615a';g.fillRect(0,0,w,h);
      return A.paint(g,0,0,w,h,opts);
    };
    const entry=fill()?.links?.find(x=>x.role==='point'&&x.pin.id===pin.id);
    if(!entry){check(false,'真实山行图找不到地标',name);return;}
    opts.mouse=[entry.x+entry.w*.5,entry.y+entry.h*.5];
    under=null;routeInk=0;
    const card=fill(),go=A.click(...opts.mouse);
    report.clicks++;
    report.drawn.push({name,routeInk,legs:walk.length});
    check(routeInk===walk.length,'地图预览线未画到终点',{name,routeInk,legs:walk.length});
    const same=pts=>pts?.length===walk.length&&pts.every((p,j)=>distance(p,walk[j])<1e-6);
    check(card?.selected?.id===pin.id&&same(card?.preview)&&go?.kind==='go'&&go.pin?.id===pin.id&&same(go.pts),
      '点选、预览、实际路线不一致',{name,pick:go?.pin?.id,shown:card?.selected?.id});
    const example=L.pins.find(p=>p.kind==='work')?.i,other=fromPin.i||pin.i;
    if(out&&(other===L.pins.length-1||other===example)){
      const file=name+'.png';fs.writeFileSync(path.join(out,file),sheet.toBuffer('image/png'));
      report.shots.push({file,from:fromPin.name,to:pin.name});
    }
  }
  const chosen=process.argv.find(a=>a.startsWith('--levels='))?.slice(9).split(/[,\s]+/);
  const D=P.DEPTH_LAND,W=P.DEPTH_WALK;
  const profile={},levels=chosen||D.order.map(i=>D.defs[i].id);
  report.obstructed=profile;
  for(const key of levels){
    const L=D.level(key);
    const {m}=P.DEPTH_CACHE.assemble(P,L.index);
    const stats=profile[key]={faces:m.m.length/3,solids:L.solids.length,labels:L.pins.length,cells:0,links:0,
      visits:0,paths:0,stepChecks:0,plans:[],observeCost:0,legacy:[],routes:[]};
    for(const k of ['p','n','m','c','w'])m[k].length=0;
    const mesh=L.solids,delta=.561,cols=Math.ceil(L.nx*L.step/delta),rows=Math.ceil(L.ny*L.step/delta);
    const count=cols*rows,from=new Int32Array(count),open=new Int32Array(count),blocked=new Uint8Array(count);
    const ix=u=>Math.round((u-L.xmin)/delta),iy=v=>Math.round((v-L.ymin)/delta);
    const cell=(u,v)=>ix(u)+iy(v)*cols;
    const info=n=>{const u=L.xmin+n%cols*delta,v=L.ymin+Math.floor(n/cols)*delta;return {u,v,z:W.base(L,u,v)};};
    const gap=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v);
    for(const b of mesh){
      const r=b.r+.533;
      for(let j=iy(b.v-r)-1;j<=iy(b.v+r)+1;j++)for(let i=ix(b.u-r)-1;i<=ix(b.u+r)+1;i++){
        const n=i+j*cols;if(n<0||n>count)continue;
        const p=info(n);if(p.z==null||p.z+.14>=b.z+b.h||p.z+8.2<b.z)continue;
        if(gap(p,b)<r)blocked[n]=1;
      }
    }
    const pass=n=>{
      if(n<0||n>=count||blocked[n])return false;
      const p=info(n),z=p.z;
      if(z==null||L.edge(p.u,p.v)<.515||L.roof(p.u,p.v)-z<7.961)return false;
      const b=D.closest(L.index,p.u,p.v,z);
      if(b&&Math.abs(D.along(b,p.u,p.v))<b.radius+1.213&&D.away(b,p.u,p.v)<(b.cable?.716:.047))return false;
      return true;
    };
    const nearest=(p,reached)=>{
      const n=cell(p.u,p.v);
      let best=null,score=1e5;
      for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
        const k=n+j*cols+i;
        if(reached&&from[k]!==-1&&!(from[k]>0)||!pass(k))continue;
        const q=info(k),d=gap(p,q);
        if(d<score){best=k;score=d;}
      }
      return score<1.41?best:null;
    };
    const start=nearest(L.start,false);assert(start!=null,'入口位置无效 '+key);
    from[start]=-1;open[0]=start;
    let fill=1;
    for(let i=0;i<fill;i++){
      const n=open[i],q=info(n);
      for(const offset of [1,-1,cols,-cols]){
        const k=n+offset;if(from[k])continue;
        if(!pass(k)){from[k]=-2;continue;}
        const b=info(k);
        if(Math.abs(b.z-q.z)>.126+delta*2.031)continue;
        open[fill++]=k;from[k]=n;
      }
    }
    stats.cells=fill;
    const advance=(p,q,action,observe)=>{
      const n=Math.max(1,Math.ceil(gap(p,q)/.079));
      let a=p;
      for(let j=1;j<=n;j++){
        const u=p.u+(q.u-p.u)*j/n,v=p.v+(q.v-p.v)*j/n,b={u,v,z:W.base(L,u,v)};
        if(!W.canStep(L,a,b)||!W.canStep(L,b,a)||Math.abs(b.z-a.z)>.293){
          check(false,'实际双向动作边被挡',{key,action,p,q,a,b});return false;
        }
        stats.stepChecks++;a=b;observe?.(b);
      }
      return true;
    };
    const align=(p,pin,record,observe)=>{
      const dist=gap(p,pin);
      if(dist>3.222&&dist<=4.42){
        // 不让测试代替玩家手移最后一步。从真实眼高朝工位看，用正式“走近”路径。
        const yaw=Math.atan2(pin.v-p.v,pin.u-p.u),pitch=-.187;
        const eye=[p.u+Math.cos(yaw)*.281,p.v+Math.sin(yaw)*.281,p.z+5.51];
        const actor={q:p,yaw,pitch,_hero:{eyeWorld:eye}};
        const pts=W.workApproach(L,actor,pin);
        check(pts?.length,'灯前没有可走近的工位',{key,p,pin});
        if(!pts?.length)return p;
        record.closer={from:p,yaw,pitch,pts};
        for(const next of [{yaw:yaw+.29},{yaw:yaw+Math.PI},{pitch:1.206},{air:true},{swim:true},{orbit:{}},{_hero:null}]){
          check(!W.workApproach(L,{...actor,...next},pin),'未看见工位却抢占 E',{key,pin,next});
        }
        const opaque={u:(eye[0]+pin.u)/2,v:(eye[1]+pin.v)/2,r:.191,z:p.z-1,h:11};
        L.solids.push(opaque);
        try{check(!W.workApproach(L,actor,pin),'穿柱拾取工位',{key,pin});}finally{L.solids.pop();}
        for(const {u,v} of pts){
          const step={u,v,z:W.base(L,u,v)};
          if(!advance(p,step,'走近 '+pin.id,observe))break;
          p=step;
        }
      }
      if(gap(p,pin)>3.222||Math.abs(p.z-pin.z)>=8.4)return p;
      const pts=W.workPath(L,p,pin);
      if(!pts?.length){check(false,'按 E 后无法就位',{key,p,pin});return p;}
      (record.align||=[]).push({from:p,pts});
      for(const {u,v} of pts){
        const step={u,v,z:W.base(L,u,v)};
        if(!advance(p,step,'E 绕到工位 '+pin.id,observe))break;
        p=step;
      }
      return p;
    };
    // 白土坡初次开图只有一处。循灯一次只走到下个落脚，必须让玩家确实走到第二个地名。
    if(key==='hearth'){
      const chart=P.DEPTH_MAP.create({book:{},canStep:W.canStep}),leg=stats.dialLegs=[];
      const found=()=>L.pins.filter(s=>chart.seen(L,s));
      let p={u:L.pins[4].u,v:L.pins[4].v,z:L.pins[4].z};
      const observe=s=>chart.observe(L,s);
      observe(p);
      for(let j=0;j<12&&found().length<2;j++){
        const pts=W.lamp(L,p,L.end);
        if(!pts?.length)break;
        for(const step of pts){
          if(!advance(p,step,'再发现',observe))break;
          p=step;
          if(found().length>=2)break;
        }
        leg.push([p.u,p.v,found().map(s=>s.name)]);
      }
      check(found().length>=2&&leg.length>1,'两处地点无法从白土坡按灯发现',leg);
      const back=chart.path(L,p,L.pins[4]);
      check(back?.length,'两处展开后没有回程路线',leg);
      for(const step of back||[]){
        if(!advance(p,step,'再发现后折返'))break;
        p=step;
      }
      check(gap(p,L.pins[4])<.103,'灯路折返到另一处',p);
    }
    const entry={u:L.start.u,v:L.start.v,z:W.base(L,L.start.u,L.start.v)};
    for(const pin of L.pins){
      const end=pin.kind==='work'?{u:pin.u-2.13,v:pin.v}:pin;
      const first=nearest(end,true);
      if(first==null){check(false,'实体阻住到达',{key,pin,end});continue;}
      // 留下旧方格捷径和真边界首次相冲的坐标。它不会出现在正式图上，也不帮助点亮任何足迹。
      const path=[];
      for(let j=first;j>0;j=from[j])path.push(info(j));
      legacy:for(let j=path.length-1;j>0;j--){
        const p=path[j],q=path[j-1],n=Math.ceil(gap(p,q)/.157);
        let a=p;
        for(let i=1;i<=n;i++){
          const u=p.u+(q.u-p.u)*i/n,v=p.v+(q.v-p.v)*i/n,b={u,v,z:W.base(L,u,v)};
          if(!W.canStep(L,a,b)){
            stats.legacy.push({pin:pin.id,a,b,rim:L.edge(u,v),overhead:L.roof(u,v)-b.z,
              nearestSolid:Math.min(...P.DEPTH_MAP.blockers(L,u,v).map(s=>gap(s,b)-s.r))});
            break legacy;
          }
          a=b;
        }
      }
      // 每条首次勘察都从只有入口的独立记录出发。上/下层与手艺点正向用实际带路，
      // 普通支线也只沿这张山径图选路，未发现前不会借助存档、后面的地标和下一次足迹。
      const book={},chart=P.DEPTH_MAP.create({book,canStep:W.canStep});
      const observe=q=>{
        const t=performance.now();
        chart.observe(L,q);stats.observeCost+=performance.now()-t;stats.visits++;
      };
      const record={id:pin.id,via:[],navigation:[]};stats.routes.push(record);
      let p=entry;observe(p);
      for(let j=0;j<67&&gap(p,end)>.268;j++){
        const pts=W.lamp(L,p,pin);
        if(!pts?.length)break;
        let ok=true;
        for(const step of pts){
          if(!advance(p,step,'沿路 '+pin.id,observe)){ok=false;break;}
          p=step;
        }
        record.via.push([p.u,p.v]);
        if(!ok||j>1&&gap(p,{u:record.via[j-2][0],v:record.via[j-2][1]})<.007)break;
      }
      if(pin.kind==='work')p=align(p,pin,record,observe);
      if(gap(p,end)>.268){check(false,'山径止步',{key,pin,end,p});continue;}
      if(!chart.seen(L,pin)){check(false,'真实经过没有记下地点',{key,pin,p});continue;}
      stats.links++;
      const ink=JSON.stringify(book),unfold=JSON.parse(ink);
      const restored=P.DEPTH_MAP.create({book:unfold,canStep:W.canStep});
      for(const [q,target] of [[p,L.pins[0]],[entry,pin]]){
        const t=performance.now(),walk=restored.path(L,q,target);
        stats.plans.push(performance.now()-t);
        if(!walk?.length){check(false,'经过后不能回访',{key,q,target});continue;}
        if(draw)confirmRoute(L,restored,q,q===entry?L.pins[0]:pin,target,walk);
        let from=q;
        for(const step of walk){
          if(!advance(from,step,'导航回访 '+target.id))break;
          from=step;
        }
        const d=gap(from,target);
        if(target.kind==='work'){
          check(d>=1.749&&d<2.414,'工位最终距离',{key,target,d});
          const at=align(from,target,record);
          check(gap(at,end)<.001,'重开后按 E 落位',{key,target,at,end});
        }
        else check(d<=.103,'地标最终距离',{key,target,d});
        record.navigation.push(walk.map(b=>[b.u,b.v]));
        stats.paths++;
      }
      check(JSON.stringify(unfold)===ink,'规划或预览不应提前点亮未到区域',{key,pin:pin.id});
    }
    check(stats.links===L.pins.length&&stats.paths===L.pins.length*2,'全部足迹双向找回',{key,links:stats.links,paths:stats.paths});
    stats.observeCost/=stats.visits;
    console.log(key,'cells',fill,'links',stats.links,'paths',stats.paths,'observe',stats.observeCost.toFixed(3),'issues',report.issues.length);
    save();global.gc?.();
  }
  assert.equal(report.issues.length,0,JSON.stringify(report.issues.slice(0,2)));
}
// 小键和提示语单测，真实读取 DEPTH_WALK 的交互状态、save.ride、相机和层号。
// 地形加载只保留当前层，缓存标为已备妥，跨层实走由 test-depth-interface/完整门路验收覆盖。
async function commands(){
  assert(draw,'--buttons 需要 --draw');
  await paper();
  const {P,ctx,load}=require('./depth-pose-fixture.cjs')();
  Object.assign(ctx,{document:global.document,Image:global.Image});
  ctx.getComputedStyle=global.getComputedStyle;
  for(const k of ['depthMap','depthLinks','depthWalk'])load(k);
  const D=P.DEPTH_LAND;
  const cells=new Map();
  P.DEPTH_CACHE={create:()=>({cells,prepare(){},ready(){return true;},failed(){return false;}})};
  P.save={soon(){}};
  const boxes=[[171,116],[205,153],[244,150],[245,446],[314,191],[326,254],[423,312],[528,348],[700,416],[1092,650],[1480,780]];
  const c=canvas.createCanvas(1531,843),g=c.getContext('2d');
  const x0=13,y0=7,rows=report.buttons={runs:[],paints:0,taps:0,spans:0,hidden:0};
  for(const [k,r] of D.runs.entries()){
    const L=D.level(r.b),entry=L.start;
    cells.clear();cells.set(r.b,{L});
    const ride={k,fromTop:false,f:.486,pause:false,sign:-1},place={rev:2,id:L.id,...entry,yaw:0,pitch:0};
    const S={fpMap:false,fpKeysHide:false,worldPoint:{rev:1,dest:null,depth:{...place,ride}}};
    const f={last:3000,p:{d:{id:'qa'}},keys:new Set(),q:{...entry},yaw:0,pitch:0};let open=false;
    const w=P.DEPTH_WALK.create({get:()=>f,settings:()=>S,home:()=>true,sync(){},toggle:()=>{open=!open;}});
    w.restore();
    const d=f.depth;
    assert(d.run&&d.run.k===k);
    const reportRide=rows.runs[k]={name:r.name,sign:d.run.sign,loaded:d.index,arrival:false};
    let state='初始';
    const hit=(a,pt)=>a&&pt.x>=a.x&&pt.y>=a.y&&pt.x<a.x+a.w&&pt.y<a.y+a.h;
    const uid=(size,x={})=>({name:r.name,state,size,...x});
    const paint=(size,expect,menu=false)=>{
      const [width,height]=size;
      rows.paints++;
      g.clearRect(0,0,width+2*x0,height+2*y0);
      w.paint(g,x0,y0,width,height,open,menu);
      const keys=d.actions||[];
      check(keys.map(p=>p.kind).join(',')===expect,'手势提示不符',uid(size,{expect,keys}));
      for(const b of keys){
        const q={x:b.x+.5*b.w,y:b.y+.5*b.h};
        check(!keys.some(a=>a!==b&&hit(a,q)),'按钮重合',uid(size,{b}));
        check(b.x>=x0-.1&&b.y>=y0-.1&&b.x+b.w<=x0+width+.1&&b.y+b.h<=y0+height+.1,'按钮压到边界',uid(size,{b}));
        check(b.w>=21&&b.h>=26,'目标过窄',uid(size,{b}));
        rows.spans++;
      }
      return keys;
    };
    const tap=(kind,keys)=>{
      const k=keys.find(p=>p.kind===kind);
      check(!!k,'少了按钮',uid(null,{kind}));
      if(!k)return;
      check(w.click(k.x+k.w*.5,k.y+k.h*.5,open),'按钮没有接受点击',uid(null,{kind}));
      rows.taps++;
    };
    for(const size of boxes){
      const sign=d.run.sign;
      state='折返';
      const keys=paint(size,'use,pause');
      const btn=keys.at(-1);
      if(!btn)continue;
      paint(size,'',true);
      check(!w.click(btn.x+1,btn.y+1,false)&&d.run.sign===sign&&!d.run.pause,'菜单吞下了旧位置',uid(size));
      rows.hidden++;
      tap('use',paint(size,'use,pause'));
      check(d.run.sign===-sign&&!d.run.pause&&S.worldPoint.depth.ride.sign===-sign,'点 E 停住或忘记方向',uid(size));
      state='悬停';tap('pause',paint(size,'use,pause'));
      check(d.run.sign===-sign&&d.run.pause&&S.worldPoint.depth.ride.pause,'点空格反而折返',uid(size));
      state='续行';tap('pause',paint(size,'pause'));
      check(!d.run.pause&&d.run.sign===-sign&&!S.worldPoint.depth.ride.pause,'续行后逆转',uid(size));
    }
    // 到站后朝着离站方向，E 下一灯，U 返回。地点与阈值均由正式 nearby 决定。
    d.run=d.go=null;d.arrival={...entry,returning:false,yaw:0};Object.assign(f.q,entry);
    d.near=w.nearby();state='离站';
    check(d.near?.type==='onward','抵达后没有前路',uid(null,{near:d.near?.type}));
    for(const size of boxes)paint(size,'use,up');
    tap('up',paint(boxes[2],'use,up'));
    check(d.run?.k===k&&d.run?.sign===-1&&!d.run.pause,'U 误向深处',uid(null,{go:!!d.go,run:d.run}));
    reportRide.arrival=!!d.run;
    d.run=d.go=d.arrival=d.near=null;Object.assign(f.q,entry);
    state='取消';d.request={label:'寻路 · 岩阶和山涧尽头的旧林间小路'};
    for(const size of boxes)paint(size,'use,cancel');
    tap('cancel',paint(boxes[2],'use,cancel'));
    check(!d.request&&!d.go,'结束指路后仍在走',uid(null));
    state='展开';tap('map',paint(boxes[0],'use,map'));
    check(open&&!d.go&&!d.run,'点 M 误触 E',uid(null));open=false;
    state='抵达边界';d.go={pts:[entry],i:0};
    const old=paint(boxes[3],'use');d.go=null;
    d.arrival={...entry,returning:false,yaw:0};d.near=w.nearby();
    tap('use',old);check(!d.go&&!d.run,'上一帧停下按钮在到站时又起步',uid(null));
    d.arrival=d.near=null;
    d.work={};state='双手占用';paint(boxes[2],'');
    d.work=null;f.air=true;state='半空';paint(boxes[2],'');
    f.air=false;d.pending=true;state='候船';paint(boxes[2],'');
    d.pending=false;S.fpKeysHide=true;d.until=0;state='收起按键';paint(boxes[2],'');
  }
  save();console.log(rows);assert.equal(report.issues.length,0,JSON.stringify(report.issues.slice(0,2)));
}
