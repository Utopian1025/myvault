// 先查海岸、门户、泊位和高低差。图上的绿色直接来自正式导航格的足底，未手填通路。
// node scripts/survey-tideway.cjs 目录 [home,brook,metro,beach,sea,lake] [spring|winter]
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,ids='home,brook,metro,beach,sea,lake',season='spring']=process.argv.slice(2);
const out=path.resolve(folder);fs.mkdirSync(out,{recursive:true});
async function survey(page){
  await page.evaluate(season=>{
    const P=window.PP,I=P.isle;
    Object.assign(P.G.save.settings,{fpHands:true,fpDist:0,fpFull:true,fpQ:'fine',fpMouse:false,fpKeysHide:true,fpSpeed:1,
      sound:false,quiet:true,weather:'clear',seasonFix:season});
    P.G.save.flags.journalWelcome=1;P.season=()=>season;
    P.setView('isle');I.sync();I.fpStart();I.fpDebug.rebuild();
  },season);
  for(const key of ids.split(',')){
    const result=await page.evaluate(k=>{
      const P=PP,I=P.isle,D=I.fpDebug,A=P.AIRWAYS,s=A.get(k);
      if((I.dest()||'home')!==k)I.travel(s.id);
      D.rebuild();
      const f=I.fpState(),n=D.nav(),g=n.g[1],h=n.h[1],V=n.V;
      const GN=Math.sqrt(g.length),node=(i,j)=>j*GN+i,grid=a=>Math.round((a+20)*2);
      const {nx,ny,nz,u0,v0,z0}=V;
      const board=[];
      for(let j=0;j<GN;j++)for(let i=0;i<GN;i++){
        const u=i*.5-20,v=j*.5-20,a=node(i,j),z=h[a];
        const x=Math.floor((u-u0)*4),y=Math.floor((v-v0)*4);
        let high=null,bottom=null;
        if(x>=0&&x<nx&&y>=0&&y<ny){
          const n=nx*ny;
          for(let t=nz-1;t>=0;t--)if(V.g[x+nx*y+t*n]){
            if(high==null)high=z0+(t+1)*.25;
            bottom=z0+t*.25;
          }
        }
        if(g[a]||high!=null){
          const w=D.waterAt(u,v)?.z;
          board.push([u,v,g[a],z,high,bottom,w??null]);
        }
      }
      const door=D.portalFrame(s.id),ship=s.berth;
      const goals=P.DEST.lamps(s.id||'sea');
      return {k,q:{...f.q},door,ship,lamps:s.id?goals:[],board};
    },key);
    fs.writeFileSync(path.join(out,key+'.json'),JSON.stringify(result));
    console.log(key,result.board.length,result.q);
  }
}
runPlaytest(survey,{nativeGPU:false,setup:page=>page.addInitScript(()=>window.requestAnimationFrame=()=>0)})
  .catch(e=>{console.error(e);process.exitCode=1;});
