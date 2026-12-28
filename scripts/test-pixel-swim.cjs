// 隔离桌面档。复现同一排下水、收回岸、群游与中断。
// node scripts/test-pixel-swim.cjs ../Desktopia-evidence/B9/actors/water
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/actors/water'),old=process.argv[3];
fs.mkdirSync(out,{recursive:true});
const png=(name,data)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
const setup=async page=>{
  if(old)for(const f of ['pet','sprites','beasts','main','eco']) {
    const script=path.resolve(old,f+'.js');
    if(fs.existsSync(script))await page.route('**/js/'+f+'.js*',r=>r.fulfill({path:script,contentType:'application/javascript'}));
  }
  await page.addInitScript(()=>{
    let seed=431;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);
  });
};
async function play(page) {
  const report={};
  await page.evaluate(()=>{
    if(window.petAPI||PP.G.isle) throw Error('请使用隔离桌面档');
    const {G,scene:S}=PP;
    PP.ui.closeAll();PP.setView('band');
    Object.assign(G.save.settings,{size:4,names:'hover',sceneZ:1.45,weather:'clear',seasonFix:'summer',autoQuiet:false,sound:false});
    const source=PP.env.at;
    PP.env.at=id=>{const r=source(id);return {...r,holiday:null,time:{...r.time,hour:12,phase:'day',light:1}};};
    const w=window.waterQA={G,S};
    let now=performance.now(),epoch=Date.now()-now;
    Date.now=()=>epoch+now;Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
    w.go=(id,size=4)=>{
      G.save.settings.size=size;
      if(S.view()!==id){S.go(id);S.update(.45);}
      PP.debug.render();
      const {L,g}=S.layout(),V=L.v;
      Object.assign(w,{L,V,g});
      return {id,zone:S.vzone(),p:V.p,cw:V.cw,u:g.u,y:g.y0,x:V.cx0,points:V.wpx?.length,fish:V.fishPixels?.length,
        spots:Object.fromEntries(Object.entries(L.spots).filter(([k,v])=>v.water||['swim','waves','hippo_home','river','icehole','pond','capybara_home'].includes(k)).map(([k,v])=>[k,[!!v.water,Math.round(v.c*g.u),Math.round(g.y0+v.r*g.u)]]))};
    };
    w.step=()=>{now+=1000/30;PP.debug.update(1/30);};
  });
  report.maps=await page.evaluate(()=>['beach','sea','lake','savanna','jungle','snow','forest','antarctic','mountain'].map(id=>waterQA.go(id)));
  const modes=[['lake','swim',['duck','frog','duck']],['jungle','river',['tiger','capybara']],['snow','icehole',['polarbear']],['lake','swim',['duck','frog'],2],['jungle','river',['capybara'],2]];
  report.cases=[];
  for(const [scene,spot,species,size=4] of modes) {
    const row=await page.evaluate(({scene,spot,species,size})=>{
      const w=waterQA,{G,S,step}=w;
      w.go(scene,size);step();const {L,V,g}=w;
      const orig=[G.all,G.pets],start=G.t,duration=5.7;
      const [l,r]=S.vzone();
      const actors=species.map(id=>PP.Pet.create(id,PP.SPECIES[id].coats[0],id,{shiny:false}));
      G.all=G.pets=actors;
      for(const [i,p] of actors.entries()) {
        Object.assign(p.d,{wild:true,scene,inHome:false});
        Object.assign(p,{x:scene==='jungle'?l+52+48*i:r-30-65*i,lane:.3+i*.25,action:null,_deskScene:scene,_deskSeen:G.t});
        p.y=p.floor;p.run('eco',PP.ACTIONS.eco,{scene,kind:'swim',spot,dur:duration});
      }
      const wet=new Set(V.fishPixels),res={scene,species,size,wet:0,land:0,stacked:0,outside:0,done:0,returned:0,maxStep:0,spots:[],ends:[]};
      let captured=0;
      res.lanes=actors.map(p=>p.swimLane);
      const stamp=document.createElement('canvas');stamp.width=G.W;stamp.height=G.H;
      const stage=document.querySelector('#stage'),finished=new Set(),sites=new Set();
      for(let tick=0;tick<1560&&finished.size<actors.length;tick++) {
        const old=actors.map(p=>[p.x,p.y]);
        step();
        let n=0;
        for(const [i,p] of actors.entries()){
          if(finished.has(p))continue;
          const d=+Math.hypot(old[i][0]-p.x,old[i][1]-p.y).toFixed(1);
          if(d>res.maxStep){res.maxStep=d;res.worst=[tick,i,old[i],p.x,p.y,p.anim];}
          if(!Number.isFinite(p.x+p.y)||p.x<16*G.S||p.x>G.W-16*G.S||p.y>G.H-2||p.y<32*G.S)res.outside++;
          if(!p.gen) {
            res.done++;finished.add(p);res.ends.push([p.x,p.y,!!p.transit,!!p.wade,!!p.surf,l,r]);
            if(!p.wade&&!p.surf&&!p.transit&&p.x>=l&&p.x<=r)res.returned++;
            p.run('idle',function*(){this.anim='idle';yield 35;});
            continue;
          }
          if(!p.surf?.water||!p.wade||p.transit)continue;
          const x=Math.round((p.x-V.cx0)/V.p),y=Math.round((p.y-g.y0)/V.p);
          if(wet.has(y*V.cw+x))res.wet++;else res.land++;
          if(actors.slice(0,i).some(q=>q.surf?.water&&Math.abs(p.x-q.x)<10*G.S&&Math.abs(p.y-q.y)<12*G.S))res.stacked++;
          if(!sites.has(i)){sites.add(i);res.spots.push([p.d.species,Math.round(p.x),Math.round(p.y)]);}
          n++;
        }
        if(n>captured||!captured&&tick===86) {
          captured=n;PP.debug.render();const ctx=stamp.getContext('2d');ctx.clearRect(0,0,G.W,G.H);
          ctx.drawImage(stage,0,0);
        }
      }
      [G.all,G.pets]=orig;
      res.seconds=+(G.t-start).toFixed(2);res.image=stamp.toDataURL();
      return res;
    },{scene,spot,species,size});
    png(scene+(size===4?'':'-small'),row.image);delete row.image;report.cases.push(row);
  }
  if(!old)report.interrupt=await page.evaluate(()=>{
    const w=waterQA,{G,S,step}=w;
    w.go('lake',4);step();
    const [lo,hi]=S.vzone(), cases=[];
    for(const stage of ['bank','entry','swim','exit']) {
      const p=PP.Pet.create('duck','white','QA',{shiny:false});
      G.all=G.pets=[p];
      Object.assign(p.d,{wild:true,scene:'lake',inHome:false});
      Object.assign(p,{x:(lo+hi)/2,lane:.65,action:null});p.y=p.floor;
      p.run('eco',PP.ACTIONS.eco,{scene:'lake',kind:'swim',spot:'swim',dur:1.2});
      for(let i=0;i<600&&p.gen;i++) {
        step();
        const check=stage==='bank'?p.target!=null:stage==='entry'?p.transit&&p.surf?.swimming:stage==='swim'?!p.transit&&p.wade>0:p.transit&&!p.surf;
        if(!check)continue;
        p.interrupt(true);
        cases.push({stage,clean:!p.transit&&!p.wade&&!p.swimLane&&!p.surf&&p.x>=lo&&p.x<=hi});
        break;
      }
    }
    return cases;
  });
  fs.writeFileSync(path.join(out,'water.json'),JSON.stringify(report,null,2));
  if(!old) {
    for(const row of report.cases) {
      assert.equal(row.land,0,JSON.stringify(row));
      assert.equal(row.outside,0);
      assert.equal(row.stacked,0);
      assert.equal(row.done,row.species.length);
      assert.equal(row.returned,row.species.length);
      assert.equal(row.spots.length,row.scene==='snow'?0:row.species.length);
      assert.ok(row.maxStep<12);
    }
    assert.equal(report.interrupt.length,4);
    assert.ok(report.interrupt.every(it=>it.clean));
  }
  return report;
}
runPlaytest(play,{setup,viewport:{width:1120,height:720}}).catch(e=>{console.error(e);process.exitCode=1;});
