// 实地比较入港点。码头两侧的步行地面、主角转身、船帮与屋檐、从码头到入口的路都要可用。
// node scripts/survey-moorings.cjs out [home,farm,...] [spring]
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const [dest,order,season='spring']=process.argv.slice(2);
const ids=order?order.split(','):['home',...fs.readdirSync('renderer/art/flight').filter(f=>f.endsWith('.js')&&f!=='home.js').map(f=>f.slice(0,-3))];
const report={};fs.mkdirSync(dest,{recursive:true});
require('os').setPriority(12);
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:800,height:712},async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let s=73317;
    Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);});
  page.setDefaultTimeout(190000);
}};
async function run(page){
 await page.evaluate(async season=>{
  const P=PP;Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpMouse:false,fpQ:'fine',islePix:false,worldHigh:false,fpDist:0});
  P.G.save.flags.journalWelcome=1;
  if(!P.g3.init())throw Error('WebGL');
  await P.AIRWAYS.warm('home');
  P.season=()=>season;
  if(!P.JOURNEY.enter(true))throw Error('展开失败');
 },season);
 for(const id of ids){
   let row=await page.evaluate(id=>{
    const A=PP.AIRWAYS,I=PP.isle,D=I.fpDebug,s=A.get(id);
    if((I.dest()||'home')!==id)I.travel(s.id);
    D.rebuild();
    const f=I.fpState(),n=D.nav(),q={...f.q};
    const {hypot,cos,sin,atan2,abs,min,max,round,PI}=Math;
    const top=(u,v,r=.01)=>A.height(s,u+s.x-24,v+s.y-24,r)-s.h;
    const ok=(u,v,z)=>{
      if(!D.navFree(1,u,v))return false;
      const h=D.surf(u,v,z+1.56).z;
      if(!Number.isFinite(h)||abs(z-h)>1.27||(D.waterAt(u,v)?.z??-200)>h+.21)return false;
      return !D.bodyHits(u,v,h,5.9);
    };
    const choose=[];
    const home=id==='home',village=id==='metro';
    const step=home?66:village?78:56;
    for(let i=0;i<2*step;i++)for(let j=0;j<2*step;j++){
      const u=i*.5+24-step/2,v=j*.5+24-step/2;
      const d=hypot(u-24,v-24);
      if(d< (home?23:18)||home&&v<40||!D.navFree(1,u,v))continue;
      const w=home?1.2:PP.DEST.walkZ(id,u,v)+1.25,z=D.surf(u,v,w).z;
      if(!Number.isFinite(z)||z<-.9||z>(village?29:11)||!ok(u,v,z))continue;
      if(top(u,v) > z+10)continue;
      const approach=hypot(u-(home?25:24),v-(home?51:43.5));
      if(home&&approach>16)continue;
      const facing=atan2(v-24,u-24);
      for(let rot=-4;rot<=4;rot++) {
        const a=facing+rot*.167,c=cos(a),b=sin(a);
        let steps=0,stable=0;
        for(let r=.5;r<=4.26;r+=.5){
          if(!ok(u-r*c,v-r*b,z))break;
          steps++;if(abs(D.surf(u-r*c,v-r*b,z+1.23).z-z)<.6)stable++;
        }
        if(steps<3)continue;
        if([-.54,.54].some(t=>!ok(u-b*t,v+c*t,z)))continue;
        let cross=-20;
        for(let r=.25;r<=2;r+=.25)for(const l of [-.52,.52])cross=max(cross,top(u+r*c-b*l,v+r*b+c*l));
        if(cross>z+6.5)continue;
        for(const offset of [2.48,3.05,3.66,4.32,4.85]){
          const x=u+c*offset,y=v+b*offset;
          let worst=-18,ice=0,empty=0,soft=0,bad=false;
          for(let a=-3.1;a<=3.1;a+=.38){
            const side=abs(a)>2.4?.92:1.38;
            for(let r=-side;r<side+.15;r+=.46){
              const h=top(x-b*a+c*r,y+c*a+b*r)-z;
              worst=max(worst,h);
              if(h>4.12){bad=true;break;}
              if(h>1.12)soft++;
              if(h<-.75)empty++;
              ice++;
            }
            if(bad)break;
          }
          if(bad||top(x,y,.869)>z+3.48)continue;
          const wing=top(x,y,3.92),mast=top(x,y,1.48);
          const score=steps*1.543+stable*.31+empty/ice*10-min(47,approach)*.38-.86*max(0,wing-z-6)-max(0,mast-z-2)*2.4
           -max(0,cross-z-1)*1.8-max(0,worst-.75)*3.86-abs(rot)*.34-abs(z-1)*.29-offset*2.44-soft*.12;
          const pt={u,v,z,out:+atan2(b,c).toFixed(4),offset,score:+score.toFixed(2),steps,empty:+(empty/ice).toFixed(2),over:+max(-50,worst).toFixed(2),wing:max(-50,wing),cross,approach:+approach.toFixed(1)};
          choose.push(pt);
        }
      }
    }
    const best=[];
    for(const c of choose.sort((a,b)=>b.score-a.score)){
      if(best.some(a=>hypot(a.u-c.u,a.v-c.v)<2.1))continue;
      if(!D.go(c.u,c.v,1))continue;
      const end=f.auto.pts.at(-1);
      if(hypot(end.u-c.u,end.v-c.v)>.44){f.auto=null;continue;}
      best.push(c);f.auto=null;
      if(best.length===10)break;
    }
    return {q,id,count:choose.length,best};
   },id);
   report[id]=row;
   console.log(id,row.count,JSON.stringify(row.best[0]||'没有'));
   fs.writeFileSync(path.join(dest,'survey.json'),JSON.stringify(report,null,2));
 }
 return ids.length;
}
runPlaytest(run,opts).catch(err=>{console.error(err);process.exitCode=1;});
