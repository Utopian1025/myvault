// 房间、栈道、附属小屋、小地图图签、翻页和跨层点击是否真的能到。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs');
const out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const data=await page.evaluate(async()=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,F=P.FORT;
    P.setView('isle');I.sync();I.fpStart();D.rebuild();D.nav();
    const f=I.fpState();f.freeMouse=false;f.mx=f.my=null;f.keys.clear();
    const c=document.createElement('canvas'),g=c.getContext('2d');c.width=1000;c.height=738;
    const render=()=>{D.mapRender(g,c.width,c.height);return D.mapState();};
    const press=b=>{if(!b)throw Error('控件缺失');D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);return render();};
    const open=lv=>{
      if(!D.mapState())D.mapToggle();
      let m=render();
      if(m.lv!==lv)m=press(m.tabs.find(b=>b[4]===lv));
      return m;
    };
    const walks=[];
    const coords=q=>[q.u,q.v,q.z,q.lv].map(n=>Math.round(n*100)/100);
    for(const lv of [1,2,3]){
      const art=P.ATLAS.warm(null,lv);
      if(!await art.ready)throw Error('底图缺失 '+lv);
      const stops=open(lv).stops;
      // 后一段起点使用上一段实走终点。中途不改坐标。
      for(const [i,p]of stops.entries()){
        let m=open(lv);
        for(let n=0;n<m.pages&&!m.links.find(l=>l.p.t===p.t);n++)m=press(m.controls.find(b=>b[4]==='next'));
        const button=m.links.find(q=>q.p.t===p.t);
        if(!button)throw Error(p.t+' 目录中找不到');
        const label=m.r.labels.find(b=>b.p.t===p.t);
        const direct=!!(label&&(i%2||p.outdoor));
        const item=direct?label:button;
        const start=coords(f.q);
        D.mapClick(item.x+item.w/2,item.y+item.h/2);
        const chose=!D.mapState()&&(f.mapGoal||f.auto);
        if(!chose&&D.mapState())D.mapToggle();
        let ticks=0,hits=0,water=0;
        while((f.auto||f.mapGoal)&&ticks<2400){
          D.tick(1/30);ticks++;
          if(f.swim)water++;
          if(D.blocked(f.q.u,f.q.v,f.q.z))hits++;
        }
        for(let k=0;k<12;k++)D.tick(1/30);
        const door=D.portalFrame(null);
        const [u,v]=p.kind==='gate'?[door.u-2.62*door.nx,door.v-2.62*door.ny]:p.t==='古城入口'?[25,9.6]:[p.u,p.v];
        const distance=Math.hypot(f.q.u-u,f.q.v-v);
        const room=F.roomAt(f.q.u,f.q.v,f.q.lv)?.id;
        const arrived=p.room?room===p.room:distance<1.72;
        const ok=!!chose&&arrived&&f.q.lv===lv&&!f.auto&&!f.mapGoal&&!hits&&!water&&!I.dest();
        walks.push({lv,t:p.t,kind:p.kind,room:p.room,direct,ok,start,end:coords(f.q),hits,water,ticks,d:+distance.toFixed(2),at:room});
        if(!ok)console.log('PLAYTEST room failed',JSON.stringify(walks.at(-1)));
        if(I.dest()||f.swim)break;
      }
    }
    return {walks,rooms:walks.filter(p=>p.room).length,labels:walks.filter(p=>p.direct).length,hits:walks.reduce((n,p)=>n+p.hits,0),ticks:walks.reduce((n,p)=>n+p.ticks,0)};
  });
  if(out)fs.writeFileSync(path.join(out,'walks.json'),JSON.stringify(data,null,2));
  const failed=data.walks.filter(p=>!p.ok);
  if(failed.length||data.rooms!==26||data.labels<6)throw Error('有地点不可达 '+data.rooms+' '+failed.map(x=>x.t).join('/'));
  return {...data,walks:data.walks.length};
},{async setup(page){await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});}})
.catch(e=>{console.error(e);process.exitCode=1;});
