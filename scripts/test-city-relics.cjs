// 古城整程寻宝。一次下潜，真实体素游过八处，逐件读取准星编号、按 E、返航、保存和回读。
// 与 test-underwater-city 的逐点往返互补。单独指定 DESKTOPIA_CITY_SHOTS 目录可留取接近时的实景。
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
async function runCityRelics(page){
  const output=process.env.DESKTOPIA_CITY_SHOTS;
  if(output)fs.mkdirSync(output,{recursive:true});
  await page.evaluate(async()=>{
    if(!PP.g3.init())throw Error('WebGL 2 未初始化');
    const I=PP.isle,C=PP.CITY,F=PP.FORT,D=I.fpDebug;
    Object.assign(PP.G.save.settings,{fpSpeed:1,fpMouse:false,fpHands:true,fpFull:true,fpKeysHide:true,fpDist:0,islePix:false});
    PP.setView('isle');I.sync();I.fpStart();D.rebuild();D.dive();
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d'),V=I.aquaCollision(),f=I.fpState();
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const render=()=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      f.last=performance.now();f._cam=null;f.camZ=null;f.eyeH=null;f.aimT=-Infinity;
      I.renderBack(ctx);I.renderFront(ctx);
      const gl=PP.g3.canvas().getContext('webgl2');
      check(!gl.isContextLost()&&!gl.getError()&&!f._herr,'帧绘制异常 '+f._herr);
    };
    f.keys.clear();render();
    const pos=()=>[f.q.u,f.q.v,f.q.z],start=pos();
    const delta=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
    const BODY=Array.from({length:12},(_,k)=>[.3*Math.cos(k*Math.PI/6),.3*Math.sin(k*Math.PI/6)]);
    BODY.push([0,0]);
    function free(u,v,z){
      if(!C.inBasin(u,v,.65)||z<C.FLOOR+.35||z>C.CEIL-1.65)return false;
      if(C.hitsTreasure(u,v,z,null,.3,-.15,1.51,null))return false;
      for(const [x,y] of BODY)for(let q=-.15;q<=1.51;q+=.2)if(V.solid(u+x,v+y,z+q))return false;
      return true;
    }
    const step=.75, n=73,plane=n*n,len=plane*30,point=i=>[-3+i%n*step,-3+Math.floor(i/n)%n*step,-25.25+Math.floor(i/plane)*step];
    const edges=new Uint8Array(len),valid=new Uint8Array(len),prev=new Int32Array(len),queue=new Int32Array(len);
    const dirs=[1,-1,n,-n,plane,-plane];
    for(let i=0;i<len;i++)if(free(...point(i)))valid[i]=1;
    for(let i=0;i<len;i++)if(valid[i]){
      for(let k=0;k<6;k+=2){
        const j=i+dirs[k];
        if(!valid[j]||k===0&&i%n===n-1||k===2&&Math.floor(i/n)%n===n-1)continue;
        const a=point(i),b=point(j);
        if(!free(...a.map((v,q)=>(v+b[q])/2)))continue;
        edges[i]|=1<<k;edges[j]|=1<<(k+1);
      }
    }
    let ticks=0;
    function swim(p,id){
      let t=0;
      for(;t<1800;t++){
        const [u,v,z]=pos(),du=p[0]-u,dv=p[1]-v,dz=p[2]-z,d=Math.hypot(du,dv);
        if(d<.13&&Math.abs(dz)<.12&&Math.abs(f.vz)<2.5)break;
        f.keys.clear();if(d>.1){f.yaw=Math.atan2(dv,du);f.keys.add('f');}
        f.keys.add(f.vz<Math.max(-8,Math.min(8,dz*6))?'up':'sink');
        D.tick(1/120);ticks++;
        check(f.swim&&!D.bodyHits(...pos()),id+' 游入实体或离水 '+JSON.stringify(pos()));
      }
      f.keys.clear();check(t<1800,id+' 游动卡住 '+JSON.stringify({at:pos(),target:p}));
    }
    function reach(id,r,excluded){
      const here=pos();
      let si=-1,best=Infinity;
      for(let i=0;i<len;i++)if(valid[i]){
        const p=point(i),d=delta(here,p);
        if(d<best&&d<1.6&&[.25,.5,.75].every(k=>free(...p.map((v,j)=>here[j]+(v-here[j])*k)))){
          si=i;best=d;
        }
      }
      check(si>=0,id+' 起点不通');
      prev.fill(-2);prev[si]=-1;queue[0]=si;
      let head=0,tail=1,goal=-1;best=Infinity;
      while(head<tail){
        const i=queue[head++],p=point(i);
        for(let k=0;k<6;k++)if(edges[i]&(1<<k)){
          const j=i+dirs[k];if(prev[j]!==-2)continue;
          prev[j]=i;queue[tail++]=j;
        }
        if(!r){const d=delta(start,p);if(d<best){best=d;goal=i;}continue;}
        const d=Math.hypot(p[0]-r.u,p[1]-r.v);
        if(d<1.6||d>3.4||Math.abs(p[2]-r.z-2)>2||excluded.includes(i))continue;
        const score=Math.abs(d-2.37)+.36*Math.abs(p[2]-r.z-2.09)+.055*delta(here,p);
        if(score>=best)continue;
        let clear=true;
        for(let t=0;t<=1;t+=.044)if(V.solid(p[0]+(r.u-p[0])*t,p[1]+(r.v-p[1])*t,p[2]+.75+(r.z+1.75-p[2]-.75)*t)){clear=false;break;}
        if(clear){best=score;goal=i;}
      }
      check(goal!==-1,id+' 没有可见的游近点 '+JSON.stringify(r));
      const route=[];
      for(let i=goal;i!==-1;i=prev[i])route.push(i);
      route.reverse();
      for(let k=0;k<route.length;k++){
        if(k&&k+1<route.length&&2*route[k]===route[k-1]+route[k+1])continue;
        swim(point(route[k]),id);
      }
      if(!r)swim(start,id);
      return goal;
    }
    const initial=PP.econ.E().fish;
    function collect(id,shot){
      const r=F.RELICS.find(q=>q.id===id),tries=[];
      check(r&&!PP.econ.E().relics?.[id],id+' 初始收藏异常');
      let hit;
      for(let j=0;j<6;j++){
        const i=reach(id,r,tries);tries.push(i);
        const [u,v,z]=pos();
        f.yaw=Math.atan2(r.v-v,r.u-u);
        f.pitch=Math.atan2((r.z+1.75-z-.75)*1.155/2.83,Math.hypot(r.u-u,r.v-v));
        render();hit=D.hot();
        if(hit?.r?.id===id)break;
      }
      check(hit?.k==='relic'&&hit.r.id===id&&!D.fpRange(hit),id+' 真实准星未命中 '+JSON.stringify({r,at:pos(),look:hit?.k}));
      let png;
      if(shot){
        const l=I.rect(),target=document.createElement('canvas');
        target.width=l.vw;target.height=l.vh;target.getContext('2d').drawImage(canvas,-l.vx0,-l.vy0);
        png=target.toDataURL().split(',')[1];
      }
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'e',code:'KeyE'}));
      window.dispatchEvent(new KeyboardEvent('keyup',{key:'e',code:'KeyE'}));
      check(PP.econ.E().relics?.[id]===true&&!D.hotFromId(F.PK.relic+r.i),id+' 按 E 后未收进背包或仍可重复拾取');
      const obtained=F.RELICS.filter(item=>PP.econ.E().relics?.[item.id]).length;
      const expected=initial+30*obtained+(obtained===8?200:0);
      check(PP.econ.E().fish===expected,id+' 拾取结算不符');
      if(obtained===8){
        PP.save.write();
        window.dispatchEvent(new KeyboardEvent('keydown',{key:'e',code:'KeyE'}));
        check(PP.econ.E().fish===expected,'重复结算');
      }
      return {id,target:[r.u,r.v,r.z],moved:delta([r.u,r.v,r.z],C.relicSites[id]),at:pos(),tries:tries.length,ticks,png};
    }
    async function returnHome(){
      reach('回池口',null,[]);
      f.keys.add('up');f.keys.add('run');for(let i=0;i<120;i++)D.tick(1/60);f.keys.clear();
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e'}));
      check(!f.swim&&!D.bodyHits(...pos(),7.8),'整程结束后未上岸');
      PP.save.write();
      const ids=F.RELICS.map(r=>r.id);
      check(ids.length===8&&await PP.save.load(),'未能回读存档');
      check(ids.every(id=>PP.econ.E().relics?.[id]),'回读丢失收藏');
      const earned=PP.econ.E().fish-initial;
      check(earned===440,'读档奖励有误 '+earned);
      return {start,end:pos(),ids,ticks,earned};
    }
    window.relicTrial={collect,returnHome};
  });
  const results=[];
  for(const id of ['bell','jar','seal','shard','candle','astro','boat','shield']){
    // 实景取图时给上一件的发现卡片留足完整展示时间，常规回归无需等动画。
    if(output&&results.length)await page.waitForTimeout(5240);
    const row=await page.evaluate(([id,shot])=>window.relicTrial.collect(id,shot),[id,!!output]);
    if(output)fs.writeFileSync(path.join(output,id+'.png'),Buffer.from(row.png,'base64'));
    delete row.png;results.push(row);console.log(id,row.at,row.ticks,'shift',row.moved);
  }
  const finish=await page.evaluate(()=>window.relicTrial.returnHome());
  return {results,finish};
}
module.exports={runCityRelics};
if(require.main===module)runPlaytest(runCityRelics,{
  nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:824,height:548},
  setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})
}).catch(err=>{console.error(err);process.exitCode=1;});
