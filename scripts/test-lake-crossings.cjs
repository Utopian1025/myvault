// 实际角色碰撞测试。每条路线只在干地落脚一次，之后只设置方向键，不借助定位或传送。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,...switches]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
async function travel(page){
  return page.evaluate(({explore})=>{
    const P=window.PP,I=P.isle,F=P.DEST,D=I.fpDebug,env=P.G.save.settings;
    Object.assign(env,{fpMouse:false,fpSpeed:1,fpMap:false,fpAutoJump:false});
    P.g3.draw=()=>null;
    P.setView('isle');I.fpStart();
    const f=I.fpState(),rows=[],round=x=>+x.toFixed(3),boots=7.8;
    function pose(x,y,z,yaw,wet=false){
      Object.assign(f.q,{u:x,v:y,z,lv:1});
      Object.assign(f,{yaw,pitch:-.03,air:false,swim:wet,under:wet,atPond:false,vz:0,bank:null,
        pose:null,waterPose:null,crouch:false,crouchT:false,auto:null,glide:false});
      f.keys.clear();
    }
    for(const id of (explore?['lake']:['lake','brook','desert','jungle','beach','sea','metro'])){
      I.travel(id);D.rebuild();const w=F.B[id].wl;
      const valid=(x,y)=>F.inside(x,y,.73,id)&&F.depth(id,x,y)<.14;
      function run(x,y,yaw,hz=60,fast=false,label='岸'){
        let g,ok=false;
        for(let n=0;n<=16;n++){
          if(valid(x,y)){
            g=D.surf(x,y,F.bed(id,x,y)+1.415);
            if(Number.isFinite(g.z)&&g.z>=w-.12&&g.z<w+4.6&&!D.bodyHits(x,y,g.z,boots)){ok=true;break;}
          }
          x-=.222*Math.cos(yaw);y-=.222*Math.sin(yaw);
        }
        const start=[round(x),round(y),round(g?.z||0)];
        if(!ok)return {id,hz,fast,label,start,error:'起点不可站'};
        pose(x,y,g.z,yaw);
        f.keys.add('f');if(fast)f.keys.add('run');
        let edge=null,exited=false,hit=false,hop=false,worst=[0],deep=0,entry=0,frames=0,stuck=0;
        const q=f.q;
        for(let n=0;n<hz*31;n++){
          const x=q.u,y=q.v,z=q.z;
          D.tick(1/hz);
          // 上岸时碰撞体由卧姿切到站姿，脚掌可以向下伸，眼睛不能随脚一起落进水里。
          if(Math.abs(z-q.z)>worst[0])worst=[Math.abs(z-q.z),x,y,z,q.u,q.v,q.z,n,+f.swim].map(round);
          if(Math.hypot(x-q.u,y-q.v)>.71||Math.abs(z-q.z)>(edge&&!f.swim?1.49:1.17))hop=true;
          if(Math.hypot(x-q.u,y-q.v)<.0001)stuck++;else stuck=0;
          if(stuck>hz*1.5)break;
          if(f.swim){
            if(!edge){edge=[q.u,q.v,q.z];entry=n;}
            if(D.bodyHits(q.u,q.v,q.z)){hit=true;break;}
            if(F.depth(id,q.u,q.v)>boots)deep++;
            frames++;
          }else if(edge){exited=true;break;}
        }
        f.keys.clear();
        for(let n=0;n<hz;n++)D.tick(1/hz);
        const dist=edge?Math.hypot(q.u-edge[0],q.v-edge[1]):0;
        return {id,label,hz,fast,start,edge:edge?.map(round),end:[q.u,q.v,q.z].map(round),swim:round(frames/hz),
          dist:round(dist),deep:round(deep/hz),walk:round(entry/hz),exited,worst,stable:exited&&!f.swim&&!f.air&&!D.bodyHits(q.u,q.v,q.z,boots),hit,hop};
      }
      if(explore){
        for(let y=13;y<20.5;y+=.5){
          for(const side of [1,-1]){
            const x=side>0?-8:34;
            rows.push(run(x,y,side===1?0:Math.PI,30));
          }
        }
        for(let x=18;x<25;x+=.5)rows.push(run(x,29.5,-Math.PI*.5,30));
        for(let x=-.31;x<3.4;x+=.25){
          rows.push(run(x,27.65,-Math.PI*.5,30,false,'入泉'));
          rows.push(run(x,2.24,Math.PI*.5,30,false,'出泉'));
        }
        break;
      }
      if(id==='lake'){
        for(const hz of [24,30,60,120]){
          rows.push(run(-10,17,0,hz,false,'穿过两湾'));
          rows.push(run(34,17,Math.PI,hz,true,'逆向快游'));
        }
        rows.push(run(22,29.5,-Math.PI*.5,60,false,'南岸至车站'));
        for(const x of [.22,.46,.71,.95,1.19,1.43,1.68,1.92]){
          rows.push(run(x,27.65,-Math.PI*.5,60,false,'入泉'));
          rows.push(run(x,2.24,Math.PI*.5,60,false,'出泉'));
        }
      }
      const dives={lake:[19.875,12.875],brook:[23.875,23.125],desert:[13.875,17.125],jungle:[13.875,23.125],
        beach:[23.25,2],sea:[11,8.25],metro:[48,32.5]};
      const [x,y]=dives[id];
      pose(x,y,w-.41,0,true);
      f.keys.add('sink');
      let hits=0;let floor=w;
      const q=f.q;
      for(let n=0;n<6*60;n++){D.tick(1/60);if(D.bodyHits(q.u,q.v,q.z))hits++;if(q.z<floor)floor=q.z;}
      f.keys.clear();f.keys.add('up');
      for(let n=0;n<6*60;n++){D.tick(1/60);if(D.bodyHits(q.u,q.v,q.z))hits++;}
      rows.push({id,label:'下潜',x,y,depth:round(F.depth(id,x,y)),reachable:round(w-floor),
        up:round(w-q.z),hits,surface:f.swim&&w-q.z<.69});
      f.keys.clear();
    }
    return rows;
  },{explore:switches.includes('--scout')});
}
runPlaytest(travel,{nativeGPU:false,setup:page=>page.addInitScript(()=>window.requestAnimationFrame=()=>0)})
  .then(rows=>{
    fs.writeFileSync(path.join(out,'crossings.json'),JSON.stringify(rows,null,2)+'\n');
    if(switches.includes('--scout'))return;
    for(const r of rows){
      const reason=JSON.stringify(r);
      if(r.label==='下潜')assert(!r.hits&&r.surface&&r.reachable>r.depth*.78,reason);
      else{
        assert(!r.hit&&!r.hop&&r.stable,reason);
        if(r.label.endsWith('泉'))assert(r.dist>19.3&&r.deep>4.54,reason);
        else assert(r.dist>(r.label==='南岸至车站'?19:31)&&r.deep>(r.fast?4.5:5),reason);
      }
    }
  }).catch(e=>{console.error(e);process.exitCode=1;});
