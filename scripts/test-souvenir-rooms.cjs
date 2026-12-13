// 已有预装家具时，逐间核实占地、可用侧、通道与照明，隔离存档、无图形渲染。
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path');
const out=process.argv[2]||'../Desktopia-evidence/rooms.json';
runPlaytest(async page=>{
 const report=await page.evaluate(()=>{
   const t=performance.now(),I=PP.isle,d=I.fpDebug,S=PP.SOUVENIR;
   PP.setView('isle');I.sync();
   const e=PP.econ.E(),L=PP.FURN.layout(e),n=L.length;
   const r={n,setup:performance.now()-t,rooms:{},fits:[],failed:[]};
   const base=JSON.stringify(L);r.baseline=JSON.parse(base);
   for(const room of PP.FORT.ROOMS){
      const f=room.id;
      const before=d.reach(f),time=performance.now();
      const ok=d.placeWall({f:'voyage_lake',room:f,r:0,u:0,v:0});
      const coord=ok?[L.at(-1).u,L.at(-1).v]:null;
      if(ok)L.pop();
      const why={},good=[];
      const bb=d.rbox(f);
      for(let i=bb[0]+.5;i<bb[2];i+=.25)for(let j=bb[1]+.5;j<bb[3];j+=.25){
        const [possible,reason]=d.fok({f:'voyage_lake',room:f,u:i,v:j,r:0});
        const key=possible?'free':reason;
        why[key]=(why[key]||0)+1;
        if(possible&&good.length<2)good.push([i,j]);
      }
      r.rooms[f]={fail:!before&&d.fitReason(),why,good,before,wall:ok,t:Math.round(performance.now()-time),coord,box:d.rbox(f),count:L.filter(x=>x.room===f).length};
   }
   if(JSON.stringify(L)!==base)throw Error('试摆修改了原件');
   for(const id of ['kit_oak','kit_clay','kit_glass'])PP.econ.give(id,30);
   for(const v of S.catalog()){
     PP.journal.note('work',{place:v.place,id:'kit_glass',verb:'craft'});
     if(!S.make(v.place))throw Error('make '+v.place);
     const ts=performance.now();
     const placed=d.putLamp(v.id,v.room);
     const check=placed&&d.reach(v.room);
     const item={id:v.id,room:v.room,ms:Math.round(performance.now()-ts),placed,check};
     r.fits.push(item);
     if(!check)r.failed.push(item.id+' in '+item.room);
   }
   r.lights=S.bulbs().length;r.total=performance.now()-t;
   return r;
 });
 fs.writeFileSync(path.resolve(out),JSON.stringify(report,null,2));
 if(report.failed.length)throw Error(JSON.stringify(report.failed));
 return {n:report.n,lights:report.lights,total:report.total,setup:report.setup};
},{async setup(p){await p.addInitScript(()=>window.requestAnimationFrame=()=>0)}}).catch(e=>{console.error(e);process.exitCode=1;});
