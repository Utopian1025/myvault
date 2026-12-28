// node scripts/test-aisle-search.cjs 证据目录 [attempts] [all]
// 每条路线可清空已知边。不通过碰撞结果抄近路，记录重新规划的具体位置。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs');
const [out,num,mode]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const data=await page.evaluate(async all=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,F=P.FORT;
    P.setView('isle');I.sync();I.fpStart();D.rebuild();D.nav();
    const f=I.fpState();f.mx=f.my=null;f.keys.clear();f.freeMouse=false;
    const c=document.createElement('canvas'),g=c.getContext('2d');c.width=1000;c.height=738;
    const data={stations:{},pairs:[],grids:window.roomGrids()};
    const test=(lv,s,t,desc)=>{
      const q=window.findWalk(s,t,lv);
      const last=q.pts?.at(-1);
      q.walks=!!q.lines&&!!last&&Math.hypot(...(data.pairs.length<2?q.goal:t).map((v,j)=>v-(j?last.v:last.u)))<.08;
      data.pairs.push({...q,s,t,lv,desc,error:last?Math.hypot(t[0]-last.u,t[1]-last.v):-1});
    };
    test(1,[33,11],[14.36,10.732],'cold');
    test(1,[14.5,12],[33.052,11.541],'reverse');
    if(all){
      for(const lv of [1,2,3]){
        const list=data.stations[lv]=[];
        await P.ATLAS.warm(null,lv).ready;
        D.mapToggle();D.mapState().lv=lv;D.mapRender(g,c.width,c.height);
        for(const a of D.mapState().stops){
          const p=D.homeWalkPoint(D.mapState(),a),from=D.mapState().stops.find(a=>a.kind==='stair');
          const q=window.findWalk(from?[from.u,from.v]:[24,38],p,lv);
          const e=q.pts?.at(-1);list.push({name:a.t,p,start:e?[e.u,e.v]:q.goal});
        }
        D.mapToggle();
        const ix=list;
        for(const a of ix)for(const b of list){
          if(a===b)continue;
          test(lv,a.start,b.p,a.name+' → '+b.name);
        }
      }
    }
    return data;
  },mode==='all');
  fs.writeFileSync(path.join(out,'cold.json'),JSON.stringify(data,null,2));
  const q=data.pairs.sort((a,b)=>b.ms-a.ms);
  console.log({count:q.length,max:q[0].ms,med:q[q.length>>1].ms,p95:q[Math.floor(q.length*.05)].ms,fail:q.filter(p=>!p.walks).length});
  // 时间受测试机负载影响。验证导航给出的安全终点、实际碰撞查询数量与重试次数。
  const bad=q.filter(p=>!p.walks||p.lines>2400||p.tries>24);
  if(bad.length)throw Error('异常 '+bad.map(p=>p.desc+' '+p.lines+' '+p.tries).slice(0,8).join('；'));
  return {pairs:q.length,maxChecks:Math.max(...q.map(p=>p.lines)),maxTries:Math.max(...q.map(p=>p.tries))};
},{async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  let body=fs.readFileSync(path.resolve(__dirname,'../renderer/js/island.js'),'utf8')
    .replace('  const navLos = (lv,','  let traceSearch; const navLos = (lv,')
    .replace('    const gap=field?.country','    if(traceSearch)traceSearch.lines++; const gap=field?.country')
    .replace('size=0;pos.fill(0);cost.fill(Infinity);', 'if(traceSearch)traceSearch.tries++; size=0;pos.fill(0);cost.fill(Infinity);')
    .replace('if(!pass(e,c,n))valid=false;',`if(!pass(e,c,n)){valid=false;if(traceSearch&&traceSearch.failed.length<98)traceSearch.failed.push([attempt,...point(c),...point(n)]);}`)
    .replace('const c=take();','const c=take();if(traceSearch)traceSearch.visits++;')
    .replace('  function planFolio(m){',`  window.roomGrids=()=>{
    const g=nav().g[1],h=nav().h[1];
    return [[14.5,11.5],[40,24]].map(([u,v])=>{
      const lines=[];
      for(let j=gi(v)-7;j<=gi(v)+7;j++){
        let line='';
        for(let i=gi(u)-7;i<=gi(u)+7;i++){
          const k=i+j*GN;
          line+=g[k]===1?(h[k]===0?'.':h[k]*4):'X';
        }
        lines.push(line);
      }return lines;
    });
  };
  window.findWalk=(s,t,lv)=>{
    const a=nav(),start=navNear(lv,...s),goal=navNear(lv,...t,true);
    if(a.edges?.[lv])a.edges[lv].fill(0);
    const temp=traceSearch={start,goal,tries:0,visits:0,lines:0,failed:[]};
    const now=performance.now();
    temp.pts=fpPlan({u:s[0],v:s[1],lv},...t,lv);
    temp.ms=performance.now()-now;
    traceSearch=null;
    return temp;
  };
  function planFolio(m){`);
  if(num&&+num>0)body=body.replace(/const strictAfter=[^;]*;/,'const strictAfter='+Number(num)+';');
  await page.route('**/js/island.js*',r=>r.fulfill({body,contentType:'text/javascript'}));
}}).catch(e=>{console.error(e);process.exitCode=1;});
