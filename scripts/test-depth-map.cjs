// node scripts/test-depth-map.cjs 证据目录 [--draw]
// 测距与地标直接来自游戏，按实际足迹开启地图；不会把整层设成已探索。--draw 使用 @napi-rs/canvas。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
global.window={PP:{}};
for(const f of ['depthLand','depthMap','fieldAtlas'])require('../renderer/js/'+f+'.js');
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
async function start(){
  if(draw){
    canvas=require('@napi-rs/canvas');
    global.Path2D=canvas.Path2D;global.Image=canvas.Image;
    global.document={createElement:()=>canvas.createCanvas(1,1),documentElement:{style:{setProperty(){}}}};
    for(const name of ['Brush','Ledger'])assert(canvas.GlobalFonts.registerFromPath(
      path.resolve(__dirname,'../renderer/art/fonts/'+name.toLowerCase()+'.woff2'),'Desktopia '+name));
    require('../renderer/art/vellum.js');
    const vellum=await canvas.loadImage(P.VELLUM);
    Object.defineProperty(vellum,'src',{get:()=>P.VELLUM,set(){}});
    global.Image=class{constructor(){return vellum;}};
  }
  const book={};
  function render(L,A,q,id,sizes){
    if(!draw)return;
    for(const [w,h,open=true] of sizes){
      const c=canvas.createCanvas(w,h),g=c.getContext('2d'),text=[];
      const fill=g.fillText.bind(g);g.fillText=(s,...args)=>{text.push(String(s));fill(s,...args);};
      g.fillStyle='#465453';g.fillRect(0,0,w,h);
      const opts={L,q,yaw:1.803,open},measure=performance.now();
      const panel=A.paint(g,0,0,w,h,opts);
      const ms=performance.now()-measure;
      const hidden=L.pins.filter(p=>!A.seen(L,p)&&text.some(s=>s.includes(p.name)));
      check(!hidden.length,'漏出未到过的地名',{id,hidden});
      const file=L.id+'-'+id+'-'+w+(open?'':'-mini')+'.png';
      if(out)fs.writeFileSync(path.join(out,file),c.toBuffer('image/png'));
      report.shots.push({file,text,ms});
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
      let v=panel;
      const actions=(v,kind)=>v.links.filter(b=>b.kind===kind);
      click(actions(v,'close')[0],'close');
      for(const b of v.links.filter(b=>b.role==='point')){
        check(known.includes(b.pin),'地图漏了地标',{...info,pin:b.pin});
        click(b,'go');
      }
      for(let j=0;j<panel.pages;j++){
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
        click(shifted.links.find(h=>h.role==='entry'),'go');
      }
    }
  }
  const wide=[[1092,694],[528,392],[326,298],[244,194],[840,592,false],[325,268,false]];
  for(const key of D.order.map(i=>D.defs[i].id)){
    const L=D.level(key),st={id:key,paths:0,probes:0,moves:0,planMs:[]};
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
Promise.resolve().then(()=>process.argv.includes('--solid')?solidChecks():start()).catch(error=>{save();console.error(error);process.exitCode=1;});
// 用正式网格、实体、洞口和 DEPTH_WALK.canStep 再走一遍。脚下接触表面的高度跟岸边可略有不同。
// 广度搜索只做模拟输入，送入地图的每段足迹和返回的每段折线仍通过真实角色检测。
function solidChecks(){
  const {P,load}=require('./inspect-traveler.cjs')();
  for(const key of ['fort_city','botany','depthLand','depthRelief','depthMap','depthLinks','depthCache','depthWalk'])load(key);
  const chosen=process.argv.find(a=>a.startsWith('--levels='))?.slice(9).split(/[,\s]+/);
  const D=P.DEPTH_LAND,W=P.DEPTH_WALK;
  const profile={},levels=chosen||D.order.map(i=>D.defs[i].id);
  report.obstructed=profile;
  for(const key of levels){
    const L=D.level(key),maker='depth'+key[0].toUpperCase()+key.slice(1);
    if(fs.existsSync(path.join(__dirname,'../renderer/js/'+maker+'.js')))load(maker);
    const {m}=P.DEPTH_CACHE.assemble(P,L.index);
    const stats=profile[key]={faces:m.m.length/3,solids:L.solids.length,labels:L.pins.length,cells:0,links:0,
      visits:0,paths:0,stepChecks:0,plans:[],observeCost:0};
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
    const book={},chart=P.DEPTH_MAP.create({book,canStep:W.canStep});
    const samples=[];
    const advance=(p,q,action)=>{
      const n=Math.max(1,Math.ceil(gap(p,q)/.157));
      let a=p;
      for(let j=1;j<=n;j++){
        const u=p.u+(q.u-p.u)*j/n,v=p.v+(q.v-p.v)*j/n,b={u,v,z:W.base(L,u,v)};
        if(!W.canStep(L,a,b)){check(false,'实际动作边被挡',{key,action,p,q,b});return false;}
        stats.stepChecks++;a=b;
      }
      return true;
    };
    for(const pin of L.pins){
      const start=pin.kind==='work'?{u:pin.u-2.13,v:pin.v}:pin;
      const first=nearest(start,true);
      if(first==null){check(false,'实体阻住到达',{key,pin,start});continue;}
      const path=[];
      for(let j=first;j>0;j=from[j])path.push(info(j));
      stats.links++;
      for(let j=path.length-1;j>=0;j--){
        if(j<path.length-1&&!advance(path[j+1],path[j],pin.id))break;
        const start=performance.now();
        chart.observe(L,path[j]);
        stats.observeCost+=performance.now()-start;stats.visits++;
      }
      if(!chart.seen(L,pin)){check(false,'真实经过没有记下地点',{key,pin,q:path[0]});continue;}
      samples.push([path[0],pin]);
    }
    const restored=P.DEPTH_MAP.create({book:JSON.parse(JSON.stringify(book)),canStep:W.canStep});
    for(const [p,b] of samples)for(const [q,pin] of [[p,L.pins[0]],[info(start),b]]){
      const t=performance.now(),path=restored.path(L,q,pin);
      stats.plans.push(performance.now()-t);
      if(!path?.length){check(false,'经过后不能回访',{key,q,pin});continue;}
      let from=q;
      for(const step of path){
        if(!advance(from,step,'导航回访 '+pin.id))break;
        from=step;
      }
      const d=gap(from,pin);
      if(pin.kind==='work')check(d>=1.749&&d<2.414,'工位最终距离',{key,pin,d});
      else check(d<=.103,'地标最终距离',{key,pin,d});
      stats.paths++;
    }
    stats.observeCost/=stats.visits;
    console.log(key,'cells',fill,'links',stats.links,'paths',stats.paths,'observe',stats.observeCost.toFixed(3),'issues',report.issues.length);
    save();
  }
  assert.equal(report.issues.length,0,JSON.stringify(report.issues.slice(0,2)));
}
