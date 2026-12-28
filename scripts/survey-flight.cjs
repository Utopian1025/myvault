// 实际进入关卡，检查码头候选的落脚面、净空、与传送门之间的步行连通性。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{gunzipSync}=require('node:zlib');
const {runPlaytest}=require('./playtest-browser.cjs');
const folder=path.resolve(process.argv[2]);fs.mkdirSync(folder,{recursive:true});
const maps=fs.readdirSync('renderer/art/flight').filter(x=>x.endsWith('.js')).map(x=>x.slice(0,-3));
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:805,height:695},async setup(page){
 await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let s=73317;
    Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
 });
}};
async function survey(page){
 await page.evaluate(async()=>{
    const P=PP;
    Object.assign(P.G.save.settings,{fpMouse:false,islePix:false,fpQ:'fine',fpHands:true,worldHigh:false,fpFull:true,fpDist:0});
    P.G.save.flags.journalWelcome=1;
    if(!P.g3.init())throw Error('WebGL2');
    P.season=()=>'spring';
    if(!P.JOURNEY.enter(true))throw Error('展开失败');
 });
 const all={};
 for(let id of process.argv[3]?.split(',')||maps){
  const zip=fs.readFileSync('renderer/art/flight/'+id+'.js','utf8').split('"')[1],raw=gunzipSync(Buffer.from(zip,'base64'));
  const w=raw.readUInt16LE(8),off=12+raw.readUInt32LE(0)*12+raw.readUInt32LE(4)*2;
  const row=await page.evaluate(async ({id,w,data})=>{
    const I=PP.isle,D=I.fpDebug;
    if((I.dest()||'home')!==id)I.travel(id==='home'?null:id);
    D.rebuild();D.nav();
    const f=I.fpState();
    for(let j=0;j<10;j++)D.tick(1/30);
    const q={...f.q},office=id==='home',st=office?[24,50.9]:[q.u,q.v];
    const alt=(u,v)=>(data[Math.floor(u-24+w/2)+Math.floor(v-24+w/2)*w]||0)-64;
    let list=[];
    const ln=office?17:20;
    for(let x=-ln;x<=ln;x+=.5)for(let y=-ln;y<=ln;y+=.5){
      if(Math.hypot(x,y)>ln)continue;
      const u=st[0]+x,v=st[1]+y,top=alt(u,v);
      if((!office&&Math.hypot(u-24,v-24)>22.3)||top>(office?6:10)||top<-2)continue;
      const z=D.surf(u,v,top+1.5).z;
      if(!Number.isFinite(z)||z<-.6||z>(office?.76:5)||D.waterAt(u,v)?.z>=z+.1||D.blocked(u,v,z)||D.bodyHits(u,v,z,8))continue;
      let room=9,area=0,soft=0;
      for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
        const r=Math.hypot(a,b),h=alt(u+a,v+b)-z;
        if(h>7.9)room=Math.min(room,r);
        if(r<2&&h>2.6)soft++;
        if(r<=3.2&&h<=3&&h>=-.9)area++;
      }
      if(room<1.45)continue;
      const score=room*2.18+area*.136-Math.hypot(x,y)*.83-soft*.44-Math.abs(z)*.69;
      list.push({u,v,z,room:+room.toFixed(2),area,score:+score.toFixed(2)});
    }
    const best=[];
    for(const c of list.sort((a,b)=>b.score-a.score))if(!best.some(b=>Math.hypot(c.u-b.u,c.v-b.v)<2.4)){
      best.push(c);if(best.length>=14)break;
    }
    const {u,v,z}=PP.AIRWAYS.get(id).berth;
    const target={u,v,z},out=[];
    for(const to of [target,q]){
      const from={...f.q};
      const launched=D.go(to.u,to.v,1),length=f.auto?.pts?.length;
      let t=0;
      if(launched){
        while(f.auto&&t++<1900){D.tick(1/30);D.doorWalk();}
        for(let n=0;n<12;n++){D.tick(1/30);D.doorWalk();}
      }
      const distance=Math.hypot(f.q.u-to.u,f.q.v-to.v);
      out.push({from,to,launched,t,length,end:{...f.q},distance,hit:D.blocked(f.q.u,f.q.v,f.q.z)});
      if(!launched||distance>.39)break;
    }
    return {q,st,count:list.length,best,out};
  },{id,w,data:[...raw.subarray(off,off+w*w)]});
  console.log(id,row.out.map(v=>[v.t,+v.distance.toFixed(2),v.hit,+(v.end.z-v.to.z).toFixed(2)].join(':')).join(','));
  all[id]=row;
  fs.writeFileSync(path.join(folder,'list.json'),JSON.stringify(all,null,2));
 }
 return {ids:Object.keys(all).length};
}
runPlaytest(survey,opts).catch(e=>{console.error(e);process.exitCode=1;});
