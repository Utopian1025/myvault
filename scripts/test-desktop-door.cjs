// 分两次渲染同一帧。先画动物再画门前景，检查实心轮廓有没有被门柱截断。
// node scripts/test-desktop-door.cjs <证据目录> [--before] [--all]。只在隔离窗口中设置时间和站位。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]),before=process.argv.includes('--before'),all=process.argv.includes('--all');
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
 const qa=await page.evaluate(all=>{
  const P=window.PP,G=P.G,errs=[],shots={},counts=[],q=PP.mainPet();
  PP.onboard?.hide();q.interrupt(true);q.desktopArrival=null;
  G.ground=273;G.W=428;G.H=288;G.t=1.42;G.isle=false;
  const cvs=document.createElement('canvas');cvs.width=G.W;cvs.height=G.H;
  const ctx=cvs.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;
  const pixels=()=>ctx.getImageData(0,0,cvs.width,cvs.height).data;
  const take=tag=>{shots[tag]=cvs.toDataURL().split(',')[1]};
  const env=P.env.get();let phase='day',season='summer',rain=0;
  const get=P.env.get;
  P.env.get=()=>({...env,season,time:{...env.time,phase},fx:{...env.fx,rain,snow:season==='winter'?.72:0}});
  const door=(s,o,x=190)=>{
    G.save.settings.size=s;
    P.doors.length=0;
    return P.openDoor(x,{phase:o===1?'open':'opening',t:.3*o,seed:23});
  };
  function start(){
    ctx.clearRect(0,0,G.W,G.H);
    P.doorsRenderBack(ctx);
  }
  function still(s,o,tag,x=190){
    door(s,o,x);start();P.doorsRenderFront?.(ctx);take(tag);
    const a=pixels();let n=0,edge=0,ground=0;
    for(let i=3;i<a.length;i+=4)if(a[i]){
      n++;
      const u=(i>>2)%G.W,y=Math.floor((i>>2)/G.W);
      if(u===0||u===G.W-1||y===0)edge++;
      if(y>=G.ground)ground++;
    }
    if(!n||edge||ground)errs.push({kind:'bounds',tag,n,edge,ground});
  }
  for(const t of [0,.33,.72,1])still(6,t,'day-'+Math.round(t*100));
  for(const size of [1,2,3,4,5,6]){
    still(size,0,'closed-'+size);
    still(size,1,'left-'+size,2);
    still(size,1,'right-'+size,G.W-2);
  }
  for([season,phase,rain] of [['spring','dawn',.66],['summer','day',0],['autumn','dusk',0],['winter','night',0]]){
    still(6,0,season+'-shut');still(6,1,season+'-lit');
  }
  phase='day';season='summer';
  const homes=new Set(Object.values(P.HAB).map(d=>d.home));
  for(const home of homes){
    const d=door(6,1);
    d.home=home;start();take('gate-'+home);
  }
  if(homes.size!==13||new Set([...homes].map(h=>shots['gate-'+h])).size!==homes.size)errs.push({kind:'habitat'});
  const pets=all?Object.keys(P.SPECIES):['cat','rabbit','hedgehog','duck','dragon','shark'];
  for(const species of pets){
    if(!P.SPECIES[species])throw Error(species);
    const d=structuredClone(q.d);d.species=species;delete d.coat;
    const p=new P.Pet(d);p.inDoor=false;p.inDen=false;p.outing=null;p.isleHide=false;
    p.held=false;p.anim='walk';p.facing=1;p.t=.315;p.eyes='open';p.mouth='w';
    const S=5,d0=door(S,1);d0.home=P.habOf(p).home;p.doorClip=d0;p.action='emerge';
    for(const x of [-13,-7,0,6,11,15,22,32]){
      p.x=d0.x+x*S;p.y=G.ground;
      start();p.render(ctx);
      const a=pixels();P.doorsRenderFront?.(ctx);const b=pixels();
      // 另画伙伴的独立蒙版，排除门洞自身。忽略半透明贴地投影。
      if([0,11,22].includes(x)&&['cat','hedgehog','rabbit','shark','duck'].includes(species))
        take(species+'-'+x);
      ctx.clearRect(0,0,G.W,G.H);p.render(ctx);
      const m=pixels();let ink=0,lost=0;
      for(let i=0;i<m.length;i+=4)if(m[i+3]>=224){
        ink++;const src=m[i+3]===255?m:a;
        if(src[i]!==b[i]||src[i+1]!==b[i+1]||src[i+2]!==b[i+2])lost++;
      }
      if(!ink||lost)errs.push({kind:'cover',species,x,ink,lost});
      counts.push([species,x,ink,lost]);
    }
  }
  // 按主循环的更新顺序实际走出和回家，覆盖中断、窄屏及任务栏非整数档。
  const steps=[],abort=[],others=G.pets;
  G.save.settings.quiet=true;
  function walk(species,size,bar,stop){
    P.doors.length=0;G.save.settings.size=size;G.bar=bar?{h:bar,free:[[0,195],[303,421]]}:null;
    G.save.settings.barSide=bar===40?'right':'left';
    const d=structuredClone(q.d);d.species=species;delete d.coat;
    const p=new P.Pet(d);p.inDoor=false;p.inDen=false;p.outing=null;p.isleHide=false;
    p.d.wild=false;G.pets=[p];
    const tick=()=>{G.t+=1/30;p.update(1/30);P.doorsUpdate(1/30);};
    const edge=(kind,f)=>{
      const [a,b]=PP.miniZone();
      if(!Number.isFinite(p.x+p.y)||p.x<a-.01||p.x>b+.01||p.y>G.ground+1||p.y<22*p.scaleMul*G.S)
        errs.push({kind,species,bar,size,f,x:p.x,y:p.y,range:[a,b]});
    };
    let done=false;
    P.petEmerge(p,bar?12:415);
    for(const direction of ['out','in']){
      if(direction==='in')P.petEnter(p,()=>{done=true;});
      const sizes=[];let base=null;
      let f=0;
      while(p.doorBusy()&&f<360){
        ++f;tick();
        if(!p.inDoor){
          edge(direction,f);
          if(p.burrowRise!=null){
            if(base===null)base=p.x;
            if(base!==p.x||p.y!==G.ground||p.scaleMul!==1)errs.push({kind:'burrow',species,f,base,x:p.x,y:p.y});
          }
          const fraction=p.burrowRise??p.scaleMul;
          if(p.transit&&fraction<.999){
            sizes.push(+fraction.toFixed(3));
            if(!stop&&['cat','hedgehog','rabbit','gardeneel'].includes(species)&&!bar&&[1,3,5,7].includes(sizes.length)){
              start();p.render(ctx);take(species+'-'+direction+'-'+sizes.length);
            }
          }
        }
        if(stop&&stop[0]===direction&&(stop[1]==='step'?sizes.length===3:P.doors[0]?.phase===stop[1])){
          p.interrupt(true);
          for(let j=0;j<35;j++)P.doorsUpdate(1/30);
          const item={species,stop,f,visible:!p.inDoor,count:P.doors.length,normal:p.scaleMul===1&&!p.transit&&!p.doorClip};
          if(!item.normal||!item.visible||item.count)errs.push({kind:'interrupt',...item});
          abort.push(item);return;
        }
      }
      const incoming=direction==='in';
      if(!stop)steps.push([species,size,bar,direction,f,sizes]);
      if(!f||f>=210||sizes.length<5||sizes.some((v,i)=>i&&(incoming?v>=sizes[i-1]:v<=sizes[i-1]))||
          p.doorBusy()||p.inDoor!==incoming||!incoming&&p.bubble||p.scaleMul!==1||p.transit||p.burrowRise!=null||p.doorClip||incoming!==done)
        errs.push({kind:'motion',species,size,bar,direction,f,sizes,hidden:p.inDoor,bubble:!!p.bubble,done});
    }
    if(stop)errs.push({kind:'never interrupted',species,stop});
    for(let j=0;j<32;j++)P.doorsUpdate(1/30);
    if(P.doors.length)errs.push({kind:'residual',species,size,bar});
  }
  for(const species of pets)walk(species,6,0);
  for(const h of [40,64])for(const species of ['dragon','cat','hedgehog','chick'])walk(species,4,h);
  for(const direction of ['in','out'])for(const phase of ['rise','opening','step'])walk('cat',3,0,[direction,phase]);
  G.bar=null;G.pets=others;
  P.env.get=get;
  return {errs,counts,shots,steps,abort};
 },all);
 for(const [k,data] of Object.entries(qa.shots))fs.writeFileSync(path.join(out,k+'.png'),Buffer.from(data,'base64'));
 delete qa.shots;
 fs.writeFileSync(path.join(out,'qa.json'),JSON.stringify(qa,null,2));
 if(!before)assert.deepEqual(qa.errs.slice(0,4),[]);
 return {positions:qa.counts.length,walks:qa.steps.length,aborts:qa.abort.length,visible:qa.counts.reduce((s,v)=>s+v[2],0),lost:qa.counts.reduce((s,v)=>s+v[3],0),errors:qa.errs.length};
},{nativeGPU:false,viewport:{width:428,height:288},initialSettings:{mode:'mini',sound:false}}).catch(e=>{console.error(e);process.exitCode=1;});
