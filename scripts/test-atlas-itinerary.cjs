// node scripts/test-atlas-itinerary.cjs 证据目录
// 使用正式的目录与地图坐标。先看一次悬停预览，再通过同一坐标选中并连走到下一站。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2];assert(out);
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const data=await page.evaluate(async()=>{
    const P=window.PP,I=P.isle,D=I.fpDebug;
    P.setView('isle');I.sync();I.fpStart();D.rebuild();D.nav();
    const f=I.fpState();f.mx=f.my=null;f.keys.clear();f.freeMouse=false;
    const c=document.createElement('canvas'),g=c.getContext('2d');
    const shots={},rows=[],bad=[];
    const snap=(id)=>{if(!shots[id])shots[id]=c.toDataURL('image/png').split(',')[1];};
    const paint=()=>{
      g.clearRect(0,0,c.width,c.height);
      D.mapRender(g,c.width,c.height);
      return D.mapState();
    };
    const press=b=>{
      if(!b)throw Error('找不到控件');
      D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);return paint();
    };
    const open=lv=>{
      f.mx=f.my=null;
      if(!D.mapState())D.mapToggle();
      let m=paint();
      if(m.lv!==lv)m=press(m.tabs.find(b=>b[4]===lv));
      return m;
    };
    const state=()=>JSON.stringify([f.q.u,f.q.v,f.q.z,f.q.lv,f.yaw,f.pitch,f.auto?.i,f.mapGoal?.u]);
    for(const l of [1,2,3,0])await P.ATLAS.warm(null,l).ready;
    await document.fonts.ready;
    let frame=0;
    for(const [w,h] of [[1056,738],[612,483],[362,319]]){
      c.width=w;c.height=h;
      for(const lv of w===612?[1,0,3,2]:[3,1,2,0]){
        const stops=open(lv).stops;
        for(const [i,p] of stops.entries()){
          let m=open(lv);
          const label=m.r.labels.find(l=>l.p.t===p.t);
          const direct=!!(label&&(i%2===0||p.outdoor)&&!m.overlay);
          if(!direct&&!m.links.length)m=press(m.controls.find(b=>b[4]==='list'));
          if(!direct)for(let j=0;j<m.pages&&!m.links.some(z=>z.p.t===p.t);j++)m=press(m.controls.find(b=>b[4]==='next'));
          const button=direct?label:m.links.find(z=>z.p.t===p.t);
          if(!button)throw Error('缺少 '+w+' '+p.t);
          const x=button.x+button.w/2,y=button.y+button.h/2;
          f.mx=x;f.my=y;
          window.routeTimes=[];
          const prior=state(),t=performance.now();
          m=paint();
          const ms=performance.now()-t,way=m.preview;
          const row={w,lv,t:p.t,times:window.routeTimes.slice(),i,direct,from:f.q.lv,ms,match:!!way&&way.name===p.t,distance:way?.length,via:way?.via};
          if(!row.match||prior!==state())bad.push({...row,why:'悬停时路线或人物不一致'});
          if(i===0||p.hollow==='pass'||p.hollow==='spring'||p.kind==='tide'||p.kind==='lift'||lv===1&&p.kind==='gate'||p.room==='green'||p.room==='kitchen'||p.room==='store'||p.room==='hut11'||p.room==='hut0'){
            for(let j=0;j<16&&m.links.some(l=>!l.walk);j++)m=paint();
            if(m.links.some(l=>!l.walk))bad.push({...row,why:'目录有未填距离'});
            snap(w+'-'+lv+'-'+(p.room||p.hollow||p.kind||'site'));
          }
          if(way){
            const reuse=paint().preview===way;row.reuse=reuse;
            if(!reuse)bad.push({...row,why:'重复规划'});
          }
          D.mapClick(x,y);
          if(D.mapState()){bad.push({...row,why:'选中没有收图'});D.mapToggle();}
          const click=f.auto?.pts?.at(-1),goal=f.mapGoal;
          if(way&&goal&&Math.hypot(way.u-goal.u,way.v-goal.v)>.001)bad.push({...row,why:'标识的落脚点不同'});
          if(way&&click&&Math.hypot(way.pts.at(-1).u-click.u,way.pts.at(-1).v-click.v)>.001)bad.push({...row,why:'预览与正式路线不同'});
          let hits=0,wet=0,ticks=0;
          while((f.auto||f.mapGoal)&&ticks<2400){
            D.tick(1/30);ticks++;frame++;
            if(f.swim)wet++;
            if(D.blocked(f.q.u,f.q.v,f.q.z))hits++;
          }
          const a=way?.pts?.at(-1);
          row.ticks=ticks;row.error=a?Math.hypot(a.u-f.q.u,a.v-f.q.v):null;
          if(f.q.lv!==lv||f.mapGoal||f.auto||wet||hits||row.error>.2)bad.push({...row,why:'步行偏差',hits,wet});
          rows.push(row);
          f.auto=f.mapGoal=f.bankAim=null;f.mx=f.my=null;
        }
      }
    }
    return {rows,bad,shots,frame};
  });
  for(const [name,image] of Object.entries(data.shots))fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(image,'base64'));
  delete data.shots;
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(data,null,2));
  console.log({goals:data.rows.length,frames:data.frame,bad:data.bad.length,first:data.bad.slice(0,2)});
  assert.equal(data.bad.length,0);
  // 城堡 42 处和石阶下方的 5 个林谷路标。三档都要完整，不能让重名地点或空壳分类凑齐总数。
  const places=new Set();
  for(const w of [1056,612,362]){
    const rows=data.rows.filter(row=>row.w===w),names=new Set(rows.map(r=>r.lv+'/'+r.t));
    assert.equal(rows.length,47);
    assert.equal(names.size,47);
    for(const t of ['雾林','采露人小屋','萤石泉','西壁隘口 · 探第一层','回家石阶'])assert(names.has('0/'+t),'缺少林谷目的地 '+t);
    if(places.size)assert.deepEqual(names,places);
    else for(const k of names)places.add(k);
    const stop=rows.find(r=>r.lv===1&&r.t==='潮汐线车站');
    assert(stop?.match&&stop.ticks>0&&stop.error!=null&&stop.error<.08,'没能实走到车站 '+w);
  }
  return {goals:data.rows.length,frames:data.frame};
},{async setup(page){
  page.setDefaultTimeout(360000);
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  if(process.argv.includes('--timings')){
    const html=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
    const body=html.replace('  const navLos = (lv,', '  let folioLine; const navLos = (lv,')
      .replace('    const gap=field?.country', '    if(folioLine)folioLine.lines++; const gap=field?.country')
      .replace('function navPath(lv,s,t,map=nav()){',`function navPath(lv,s,t,map=nav()){
        if(window.routeTimes){
          folioLine={lv,s,t,ms:performance.now(),lines:0,tries:0,visited:0,grid:0};
          window.routeTimes.push(folioLine);
        }`)
      .replace('const path=searchGrid(map,lv,si,ti,streets);','const started=performance.now(),path=searchGrid(map,lv,si,ti,streets); if(folioLine)folioLine.grid=performance.now()-started;')
      .replace('size=0;pos.fill(0);cost.fill(Infinity);','if(folioLine)folioLine.tries++; size=0;pos.fill(0);cost.fill(Infinity);')
      .replace('const c=take();','const c=take();if(folioLine)folioLine.visited++;')
      .replaceAll('}finally{routeVox=prior;}', '}finally{routeVox=prior; if(folioLine){folioLine.ms=performance.now()-folioLine.ms;folioLine=null;}}');
    await page.route('**/js/island.js*',r=>r.fulfill({body,contentType:'text/javascript'}));
  }
}}).catch(e=>{console.error(e);process.exitCode=1;});
